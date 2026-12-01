
package com.example.demo.controller;

import com.example.demo.domain.PaymentSchedule;
import com.example.demo.service.PaymentScheduleService;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

// Handles HTTP requests for payment schedules
@RestController
@CrossOrigin(origins = {"http://localhost:5173", "http://127.0.0.1:5173"})
@RequestMapping("/api/payment-schedules")
public class PaymentScheduleController {

    private final PaymentScheduleService paymentScheduleService;

    // Spring Boot automatically injects the service
    public PaymentScheduleController(
            PaymentScheduleService paymentScheduleService) {

        this.paymentScheduleService = paymentScheduleService;
    }

    // GET: Retrieve a payment schedule using its loan ID
    @GetMapping("/loan/{loanId}")
    public PaymentSchedule getScheduleByLoanId(
            @PathVariable Integer loanId) {

        return paymentScheduleService.getScheduleByLoanId(loanId);
    }

    // GET: All payment schedules for one customer's loans
    // Example URL: /api/payment-schedules/customer/1
    @GetMapping("/customer/{customerId}")
    public List<PaymentSchedule> getSchedulesByCustomer(
            @PathVariable Integer customerId) {

        return paymentScheduleService.getSchedulesByCustomerId(customerId);
    }

    // POST: Create a new payment schedule
    @PostMapping
    public PaymentSchedule createSchedule(
            @RequestBody PaymentSchedule schedule) {

        return paymentScheduleService.createSchedule(schedule);
    }


    // PUT: Update a payment schedule using its loan ID
    @PutMapping("/loan/{loanId}")
    public PaymentSchedule updateSchedule(
            @PathVariable Integer loanId,
            @RequestBody PaymentSchedule updatedSchedule) {

        return paymentScheduleService.updateSchedule(
                loanId, updatedSchedule);
    }

    @PutMapping("/loan/{loanId}/frequency")
    public PaymentSchedule saveLoanFrequency(
            @PathVariable Integer loanId,
            @RequestBody Map<String, String> request) {
        return paymentScheduleService.saveLoanFrequency(loanId, request.get("frequency"));
    }


}
