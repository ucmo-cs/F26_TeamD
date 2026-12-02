
package com.example.demo.service;

import com.example.demo.domain.Loan;
import com.example.demo.domain.PaymentSchedule;
import com.example.demo.repository.LoanRepository;
import com.example.demo.repository.PaymentScheduleRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Service
public class PaymentScheduleService {

    private final PaymentScheduleRepository paymentScheduleRepository;
    private final LoanRepository loanRepository;
    private final LoanCalculator loanCalculator;

    // Constructor
    public PaymentScheduleService(
            PaymentScheduleRepository paymentScheduleRepository,
            LoanRepository loanRepository,
            LoanCalculator loanCalculator) {

        this.paymentScheduleRepository = paymentScheduleRepository;
        this.loanRepository = loanRepository;
        this.loanCalculator = loanCalculator;
    }

    // Monthly payments are limited to days 1-28 so the date exists in every month.
    private static final int LAST_MONTHLY_DAY = 28;

    // The first payment date sets the recurrence: the same date every month (MONTHLY)
    // or the same day of the week (WEEKLY / BIWEEKLY). It can't be in the past.
    private void validateNextPaymentDate(LocalDate date, String frequency) {
        if (date == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Next payment date is required");
        }
        if (date.isBefore(LocalDate.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "The first payment date can't be in the past");
        }
        if ("MONTHLY".equals(frequency) && date.getDayOfMonth() > LAST_MONTHLY_DAY) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Monthly payments must be on day 1-" + LAST_MONTHLY_DAY + " of the month");
        }
    }

    // GET: Find a payment schedule using the loan ID
    public PaymentSchedule getScheduleByLoanId(Integer loanId) {

        PaymentSchedule schedule = paymentScheduleRepository
                .findByLoan_LoanId(loanId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Payment schedule not found"
                ));

        // Get the loan connected to this schedule
        Loan loan = schedule.getLoan();

        // Calculate the estimated payoff date
        if (loan.getRemainingBalance().compareTo(BigDecimal.ZERO) > 0) {

            schedule.setEstimatedPayoffDate(
                    loanCalculator.calculatePayoffDate(
                            loan.getRemainingBalance(),
                            loan.getInterestRate(),
                            schedule.getPaymentAmount(),
                            schedule.getFrequency(),
                            schedule.getNextPaymentDate()
                    )
            );

        } else {
            // Loan is already paid off
            schedule.setEstimatedPayoffDate(null);
        }

        return schedule;
    }

    // GET: All payment schedules for one customer's loans
    // Loans without a schedule are simply not in the list (no 404)
    public List<PaymentSchedule> getSchedulesByCustomerId(Integer customerId) {
        return paymentScheduleRepository.findByLoan_Customer_CustomerId(customerId);
    }

    // Save a customer's selected repayment frequency, creating the schedule if needed.
    public PaymentSchedule saveLoanFrequency(Integer loanId, String requestedFrequency) {
        String frequency = requestedFrequency == null ? "" : requestedFrequency.toUpperCase();
        if (!frequency.equals("MONTHLY") && !frequency.equals("BIWEEKLY") && !frequency.equals("WEEKLY")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Frequency must be MONTHLY, BIWEEKLY, or WEEKLY");
        }

        Loan loan = loanRepository.findById(loanId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Loan not found"));
        int remainingMonths = loanCalculator.calculateRemainingMonths(loan.getLoanDate(), loan.getLoanTermMonths());
        if (remainingMonths <= 0 || loan.getRemainingBalance().compareTo(BigDecimal.ZERO) <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Loan is not available for scheduling");
        }

        BigDecimal minimumPayment = loanCalculator.calculateMinimumPayment(
                loan.getRemainingBalance(), loan.getInterestRate(), remainingMonths, frequency);
        PaymentSchedule schedule = paymentScheduleRepository.findByLoan_LoanId(loanId)
                .orElseGet(PaymentSchedule::new);
        schedule.setLoan(loan);
        schedule.setFrequency(frequency);
        schedule.setPaymentAmount(minimumPayment);
        schedule.setNextPaymentDate(switch (frequency) {
            case "WEEKLY" -> LocalDate.now().plusWeeks(1);
            case "BIWEEKLY" -> LocalDate.now().plusWeeks(2);
            default -> {
                LocalDate next = LocalDate.now().plusMonths(1);
                yield next.getDayOfMonth() > LAST_MONTHLY_DAY
                        ? next.withDayOfMonth(LAST_MONTHLY_DAY) : next;
            }
        });
        return paymentScheduleRepository.save(schedule);
    }

    // POST: Create a new payment schedule
    public PaymentSchedule createSchedule(PaymentSchedule schedule) {

        // Make sure a loan ID was provided
        if (schedule.getLoan() == null ||
                schedule.getLoan().getLoanId() == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Loan ID is required"
            );
        }

        Integer loanId = schedule.getLoan().getLoanId();

        // Check whether the loan exists
        Loan loan = loanRepository.findById(loanId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Loan not found"
                ));

        // Prevent duplicate payment schedules
        if (paymentScheduleRepository.findByLoan_LoanId(loanId).isPresent()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Payment schedule already exists for this loan"
            );
        }

        // Validate payment frequency
        String frequency = schedule.getFrequency();

        if (frequency == null ||
                (!frequency.equals("MONTHLY") &&
                        !frequency.equals("BIWEEKLY") &&
                        !frequency.equals("WEEKLY"))) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Frequency must be MONTHLY, BIWEEKLY, or WEEKLY"
            );
        }

        // Payment amount must be positive
        if (schedule.getPaymentAmount() == null ||
                schedule.getPaymentAmount().compareTo(BigDecimal.ZERO) <= 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Payment amount must be greater than zero"
            );
        }

        // Require a valid first payment date
        validateNextPaymentDate(schedule.getNextPaymentDate(), frequency);

        // Calculate how many months are left on the loan
        int remainingMonths = loanCalculator.calculateRemainingMonths(
                loan.getLoanDate(),
                loan.getLoanTermMonths()
        );

        // Check whether the loan term has already ended
        if (remainingMonths <= 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Loan repayment term has already ended"
            );
        }

        // Calculate the minimum required payment
        BigDecimal minimumPayment = loanCalculator.calculateMinimumPayment(
                loan.getRemainingBalance(),
                loan.getInterestRate(),
                remainingMonths,
                schedule.getFrequency()
        );

        // Reject payments below the minimum
        if (schedule.getPaymentAmount().compareTo(minimumPayment) < 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Payment must be at least $" + minimumPayment
            );
        }

        // Link the schedule to the existing loan
        schedule.setLoan(loan);
        schedule.setScheduleId(null);

        // Save the schedule to MySQL
        return paymentScheduleRepository.save(schedule);
    }


    // PUT: Update an existing payment schedule
    public PaymentSchedule updateSchedule(
            Integer loanId, PaymentSchedule updatedSchedule) {

        // Find the existing schedule
        PaymentSchedule existingSchedule = getScheduleByLoanId(loanId);

        // Validate payment frequency
        String frequency = updatedSchedule.getFrequency();

        if (frequency == null ||
                (!frequency.equals("MONTHLY") &&
                        !frequency.equals("BIWEEKLY") &&
                        !frequency.equals("WEEKLY"))) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Frequency must be MONTHLY, BIWEEKLY, or WEEKLY"
            );
        }

        // Validate payment amount
        if (updatedSchedule.getPaymentAmount() == null ||
                updatedSchedule.getPaymentAmount()
                        .compareTo(BigDecimal.ZERO) <= 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Payment amount must be greater than zero"
            );
        }

        // Validate the first payment date
        validateNextPaymentDate(updatedSchedule.getNextPaymentDate(), frequency);

        // Get the loan connected to this payment schedule
        Loan loan = existingSchedule.getLoan();

        // Calculate the remaining repayment months
        int remainingMonths = loanCalculator.calculateRemainingMonths(
                loan.getLoanDate(),
                loan.getLoanTermMonths()
        );

        // Reject schedules if the repayment term has ended
        if (remainingMonths <= 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Loan repayment term has already ended"
            );
        }

        // Calculate the minimum payment for the selected frequency
        BigDecimal minimumPayment = loanCalculator.calculateMinimumPayment(
                loan.getRemainingBalance(),
                loan.getInterestRate(),
                remainingMonths,
                frequency
        );

        // Reject payments below the minimum
        if (updatedSchedule.getPaymentAmount().compareTo(minimumPayment) < 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Payment must be at least $" + minimumPayment
            );
        }

        // Update the existing schedule
        existingSchedule.setFrequency(frequency);
        existingSchedule.setPaymentAmount(
                updatedSchedule.getPaymentAmount());
        existingSchedule.setNextPaymentDate(
                updatedSchedule.getNextPaymentDate());

        // Save changes to MySQL
        return paymentScheduleRepository.save(existingSchedule);
    }

}
