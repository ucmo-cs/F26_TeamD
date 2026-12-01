package com.example.demo.service;

import com.example.demo.domain.Customer;
import com.example.demo.domain.Loan;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;

@Service
public class AdminService {

    private final CustomerService customerService;
    private final LoanService loanService;
    private final EmailService emailService;

    public AdminService(CustomerService customerService,
                        LoanService loanService,
                        EmailService emailService) {
        this.customerService = customerService;
        this.loanService = loanService;
        this.emailService = emailService;
    }

    @Transactional
    public Loan createCustomerAndLoan(Customer customer, Loan loan) {

        if (customer == null || loan == null) {
            throw new IllegalArgumentException(
                    "Customer and loan information are required");
        }

        // Generate a temporary password
        String temporaryPassword = generateTemporaryPassword();

        // CustomerService will hash this password before saving
        customer.setPassword(temporaryPassword);
        customer.setMustChangePassword(true);

        // Create the customer
        Customer savedCustomer = customerService.createCustomer(customer);

        // Create the loan for the new customer
        loan.setLoanId(null);
        loan.setCustomer(savedCustomer);
        Loan savedLoan = loanService.createLoan(loan);

        // Send login information to Mailtrap Sandbox
        emailService.sendWelcomeEmail(
                savedCustomer.getEmail(), temporaryPassword);

        return savedLoan;
    }

    private String generateTemporaryPassword() {
        String uppercase = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
        String lowercase = "abcdefghijklmnopqrstuvwxyz";
        String digits = "0123456789";
        String special = "!@#$%^&*";
        String characters = uppercase + lowercase + digits + special;
        SecureRandom random = new SecureRandom();
        StringBuilder password = new StringBuilder();

        // CustomerService requires all four character classes.
        password.append(uppercase.charAt(random.nextInt(uppercase.length())));
        password.append(lowercase.charAt(random.nextInt(lowercase.length())));
        password.append(digits.charAt(random.nextInt(digits.length())));
        password.append(special.charAt(random.nextInt(special.length())));
        for (int i = password.length(); i < 12; i++) {
            password.append(
                    characters.charAt(random.nextInt(characters.length())));
        }

        for (int i = password.length() - 1; i > 0; i--) {
            int j = random.nextInt(i + 1);
            char current = password.charAt(i);
            password.setCharAt(i, password.charAt(j));
            password.setCharAt(j, current);
        }

        return password.toString();
    }
}
