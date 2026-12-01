package com.example.demo.controller;

import com.example.demo.service.LoginService;
import com.example.demo.service.CustomerService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

// Single login endpoint used by the frontend login form.
// The form has one "username" field: it is checked as an admin username first,
// then as a customer email.
@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = {"http://localhost:5173", "http://127.0.0.1:5173"})
public class AuthController {

    private final LoginService loginService;
    private final CustomerService customerService;

    public AuthController(LoginService loginService, CustomerService customerService) {
        this.loginService = loginService;
        this.customerService = customerService;
    }

    // POST /api/auth/login  body: {"username": "...", "password": "..."}
    // 200: {"role": "admin" | "customer", "id": 1, "displayName": "..."}
    // 401: {"message": "Invalid username or password"}
    @PostMapping("/login")
    public ResponseEntity<Map<String, Object>> login(@RequestBody Map<String, String> request) {
        String username = request.get("username");
        String password = request.get("password");

        var admin = loginService.authenticateAdmin(username, password);
        if (admin.isPresent()) {
            return ResponseEntity.ok(Map.of(
                    "role", "admin",
                    "id", admin.get().getAdminId(),
                    "displayName", admin.get().getUsername()));
        }

        var customer = loginService.authenticateCustomer(username, password);
        if (customer.isPresent()) {
            return ResponseEntity.ok(Map.of(
                    "role", "customer",
                    "id", customer.get().getCustomerId(),
                    "displayName", customer.get().getName(),
                    "mustChangePassword", customer.get().isMustChangePassword()));
        }

        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(Map.of("message", "Invalid username or password"));
    }

    @PostMapping("/change-temporary-password")
    public ResponseEntity<Void> changeTemporaryPassword(@RequestBody Map<String, String> request) {
        try {
            Integer customerId = Integer.valueOf(request.get("customerId"));
            customerService.changeTemporaryPassword(customerId,
                    request.get("currentPassword"), request.get("newPassword"));
            return ResponseEntity.noContent().build();
        } catch (NumberFormatException | NullPointerException error) {
            return ResponseEntity.badRequest().build();
        }
    }
}
