
package com.example.demo.controller;

import com.example.demo.domain.Loan;
import com.example.demo.service.LoanService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.Map;
import java.util.List;
import java.util.Map;

// Handles incoming HTTP requests
@CrossOrigin(origins = {"http://localhost:5173", "http://127.0.0.1:5173"})
@RestController
@RequestMapping("/api/loans")
public class LoanController {

    private final LoanService loanService;

    // Spring provides LoanService automatically
    public LoanController(LoanService loanService) {
        this.loanService = loanService;
    }

    // GET: Retrieve all loans
    @GetMapping
    public List<Loan> getAllLoans() {
        return loanService.getAllLoans();
    }

    // GET: Retrieve all loans for one customer
    // Example URL: /api/loans/customer/1
    @GetMapping("/customer/{customerId}")
    public List<Loan> getLoansByCustomer(@PathVariable Integer customerId) {
        return loanService.getLoansByCustomerId(customerId);
    }

    // GET: Retrieve one loan by ID
    @GetMapping("/{id}")
    public ResponseEntity<Loan> getLoanById(@PathVariable Integer id) {
        return loanService.getLoanById(id)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    // POST: Create a new loan
    @PostMapping
    public ResponseEntity<Loan> createLoan(@RequestBody Loan loan) {
        Loan savedLoan = loanService.createLoan(loan);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(savedLoan);
    }

    // POST: Make a payment on a loan
    // Example URL: /api/loans/1/payments   body: {"amount": 500.00, "frequency": "WEEKLY"}
    // Returns the loan with its new remaining balance
    @PostMapping("/{id}/payments")
    public Loan makePayment(
            @PathVariable Integer id,
            @RequestBody Map<String, Object> request) {
        Object amountValue = request.get("amount");
        BigDecimal amount = amountValue instanceof Number
                ? new BigDecimal(amountValue.toString()) : null;
        String frequency = request.get("frequency") instanceof String value ? value : null;
        return loanService.makePayment(id, amount, frequency);
    }

    // PUT: Update a loan's remaining balance
    // Example URL: /api/loans/1/balance
    @PutMapping("/{id}/balance")
    public Loan updateLoanBalance(
            @PathVariable Integer id,
            @RequestBody Map<String, BigDecimal> request) {

        // Read remainingBalance from the JSON request
        BigDecimal newBalance = request.get("remainingBalance");

        // Ask the service to update the database
        return loanService.updateLoanBalance(id, newBalance);
    }
}
