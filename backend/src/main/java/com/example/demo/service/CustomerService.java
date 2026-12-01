
package com.example.demo.service;

import com.example.demo.domain.Customer;
import com.example.demo.repository.CustomerRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import java.util.regex.Pattern;
import java.util.List;
import java.util.regex.Pattern;

@Service
public class CustomerService {

    // Allows us to access the customers table in MySQL
    private final CustomerRepository customerRepository;

    private static final Pattern CUSTOMER_NAME =
            Pattern.compile("[A-Za-z'-]{2,50} [A-Za-z'-]{2,50}");
    // Username may contain punctuation (except whitespace and @); domain labels
    // contain only letters/numbers and are separated by dots.
    private static final Pattern CUSTOMER_EMAIL = Pattern.compile(
            "[^\\s@]{1,24}@[A-Za-z0-9]+(?:\\.[A-Za-z0-9]+)+"
    );

    private void validateCustomerEmail(String email) {
        if (!CUSTOMER_EMAIL.matcher(email).matches()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Email must have a username under 25 characters and a valid domain, with no spaces"
            );
        }
    }

    private void validateCustomerName(String name) {
        if (!CUSTOMER_NAME.matcher(name).matches()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Customer name must contain a first and last name, each 2-50 characters, using only letters, apostrophes, or hyphens"
            );
        }
    }
    // Used to securely hash passwords before saving them
    private final BCryptPasswordEncoder passwordEncoder =
            new BCryptPasswordEncoder();

    // //Regex pattern checking password for requirements.
    private static final Pattern PASSWORD_PATTERN = Pattern.compile(
        "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9\\s])\\S{8,20}$");

    public boolean isValidPassword(String password){
        return password != null && PASSWORD_PATTERN.matcher(password).matches();
    }
    private String getPasswordError(String password) {
    if (password.matches(".*\\s.*"))
        return "Password must not contain spaces.";
    if (password.length() < 8)
        return "Password must be at least 8 characters.";
    if (password.length() > 20)
        return "Password must be no more than 20 characters.";
    if (!password.matches(".*[A-Z].*"))
        return "Password must include an uppercase letter.";
    if (!password.matches(".*[a-z].*"))
        return "Password must include a lowercase letter.";
    if (!password.matches(".*\\d.*"))
        return "Password must include a number.";
    if (!password.matches(".*[^A-Za-z0-9\\s].*"))
        return "Password must include a special character.";
    return null;
}

    // Spring Boot automatically provides the repository
    public CustomerService(CustomerRepository customerRepository) {
        this.customerRepository = customerRepository;
    }

    // POST: Create a new customer
    public Customer createCustomer(Customer customer) {

        // Make sure the customer has a name
        if (customer.getName() == null ||
                customer.getName().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Customer name is required"
            );
        }
        validateCustomerName(customer.getName());

        // Make sure the customer has an email
        if (customer.getEmail() == null ||
                customer.getEmail().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Customer email is required"
            );
        }
        validateCustomerEmail(customer.getEmail());

        // Make sure the customer has a password
        if (customer.getPassword() == null ||
                customer.getPassword().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Customer password is required"
            );
        }

        String passwordError = getPasswordError(customer.getPassword());
        if(passwordError != null){
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, passwordError);
        }

        // Check whether the email already exists
        if (customerRepository.existsByEmail(customer.getEmail())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Email already exists"
            );
        }

        // Never let the request choose the customer ID
        customer.setCustomerId(null);

        // Hash the password before saving it in MySQL
        customer.setPassword(
                passwordEncoder.encode(customer.getPassword())
        );

        // Save the customer in MySQL
        return customerRepository.save(customer);
    }


    // GET: Retrieve all customers from MySQL
    public List<Customer> getAllCustomers() {

        // findAll() retrieves every customer in the customers table
        return customerRepository.findAll();
    }

    // GET: Retrieve one customer using their customer ID
    public Customer getCustomerById(Integer customerId) {

        // Search MySQL for the customer
        return customerRepository.findById(customerId)

                // If the customer doesn't exist, return HTTP 404
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Customer not found"
                ));
    }

    public void changeTemporaryPassword(Integer customerId, String currentPassword, String newPassword) {
        Customer customer = getCustomerById(customerId);
        if (!customer.isMustChangePassword()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "This account does not require an initial password change");
        }
        if (currentPassword == null || !passwordEncoder.matches(currentPassword, customer.getPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Temporary password is incorrect");
        }
        String passwordError = getPasswordError(newPassword == null ? "" : newPassword);
        if (passwordError != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, passwordError);
        }
        customer.setPassword(passwordEncoder.encode(newPassword));
        customer.setMustChangePassword(false);
        customerRepository.save(customer);
    }


    // PUT: Update an existing customer's information
    public Customer updateCustomer(Integer customerId, Customer updatedCustomer) {

        // Find the customer or return HTTP 404 if not found
        Customer existingCustomer = getCustomerById(customerId);

        // Make sure the updated name is not empty
        if (updatedCustomer.getName() == null ||
                updatedCustomer.getName().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Customer name is required"
            );
        }
        validateCustomerName(updatedCustomer.getName());

        // Make sure the updated email is not empty
        if (updatedCustomer.getEmail() == null ||
                updatedCustomer.getEmail().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Customer email is required"
            );
        }
        validateCustomerEmail(updatedCustomer.getEmail());

        // Prevent another customer from using the same email
        if (!existingCustomer.getEmail().equals(updatedCustomer.getEmail())
                && customerRepository.existsByEmail(updatedCustomer.getEmail())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Email already exists"
            );
        }

        // Update only the allowed fields
        existingCustomer.setName(updatedCustomer.getName());
        existingCustomer.setEmail(updatedCustomer.getEmail());
        existingCustomer.setPhone(updatedCustomer.getPhone());

        // Keep the original customer ID and hashed password unchanged

        System.out.println("updateCustomer password received: " + updatedCustomer.getPassword());

        String newPassword = updatedCustomer.getPassword();
        if(newPassword != null && !newPassword.isBlank()){

            String passwordError = getPasswordError(newPassword);
            if(passwordError != null){
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, passwordError);
            }

            existingCustomer.setPassword(passwordEncoder.encode(newPassword));
        }
        return customerRepository.save(existingCustomer);
    }


    // DELETE: Delete an existing customer
    public void deleteCustomer(Integer customerId) {

        // Find the customer or return 404 if they don't exist
        Customer customer = getCustomerById(customerId);

        // Delete the customer from MySQL
        customerRepository.delete(customer);
    }



}
