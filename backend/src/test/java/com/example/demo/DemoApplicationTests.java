package com.example.demo;

import com.example.demo.domain.Customer;
import com.example.demo.domain.Loan;
import com.example.demo.repository.CustomerRepository;
import com.example.demo.repository.PaymentScheduleRepository;
import com.example.demo.service.CustomerService;
import com.example.demo.repository.LoanRepository;
import com.example.demo.service.LoanCalculator;
import com.example.demo.service.LoanService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import org.springframework.boot.test.context.SpringBootTest;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import org.junit.jupiter.api.DisplayName;
import com.example.demo.repository.CustomerRepository;
import com.example.demo.service.CustomerService;


class DemoApplicationTests {

    private CustomerRepository customerRepository;
    private CustomerService customerService;

    //pulls loan service and repository to the class
    private LoanRepository loanRepository;
    private LoanService loanService;

    @BeforeEach
    void setUp() {
        //Set up customer service and repository
        customerRepository = mock(CustomerRepository.class);
        customerService = new CustomerService(customerRepository);
        //Set up loan service and repository
        loanRepository = mock(LoanRepository.class);
        loanService = new LoanService(loanRepository, customerRepository, new LoanCalculator(), mock(PaymentScheduleRepository.class));
        when(customerRepository.existsByEmail("alice@example.com")).thenReturn(false);
        when(customerRepository.save(any(Customer.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void acceptsValidCustomerName() {
        Customer customer = customer("John Doe");

        assertDoesNotThrow(() -> customerService.createCustomer(customer));
    }

    @Test
    void rejectsCustomerNameWithUnderscore() {
        assertInvalidCustomerName("John_Doe");
    }

    @Test
    void rejectsCustomerNameWithOneCharacterLastName() {
        assertInvalidCustomerName("John D");
    }

    @Test
    void rejectsCustomerNameWithPartOverFiftyCharacters() {
        assertInvalidCustomerName("JJJJJJJJJJOOOOOOOOOOHHHHHHHHHHNNNNNNNNNN DOE");
    }

    @Test
    void rejectsCustomerNameWithoutSpace() {
        assertInvalidCustomerName("JohnDoe");
    }

    @Test
    void rejectsCustomerNameContainingNumbers() {
        assertInvalidCustomerName("John Doe123");
    }

    //Caleb Test Case
    //Below is test case 1: Payment Field
    //Portal / Screen: Customer Page (Loan Payment Pop-up)
    //Input Under Test: Loan Payment Value
    //Rule: Value must be a whole number between or equal
    //to the minim payment and total value of the loan

    @Test void acceptsPaymentBetweenValidRange(){
        assertTestCaseValid(BigDecimal.valueOf(1000), 1);
    }

    @Test void acceptsMinPayment(){
        assertTestCaseValid(BigDecimal.valueOf(856.08), 1);

    }
    @Test void acceptsMaxPayment(){
        assertTestCaseValid(BigDecimal.valueOf(10000),1);
    }
    @Test void rejectValueUnderTheValidRange(){
        assertTestCaseInvalid(BigDecimal.valueOf(50), 1, "Payment must be above the minimum payment");
    }
    @Test void rejectValueOverTheValidRange(){
        assertTestCaseInvalid(BigDecimal.valueOf(1000000), 1, "Payment cannot be more than the remaining balance of $10000");
    }

    @Test void rejectNegativeInTheValidRange(){
        assertTestCaseInvalid(BigDecimal.valueOf(-200), 1, "Payment amount must be greater than zero");
    }


    @Test
    void acceptsEmailWithAlphanumericUsername() {
        assertDoesNotThrow(() -> customerService.createCustomer(
                customer("John Doe", "John123@gmail.com")));
    }

    @Test
    void acceptsEmailWithUnderscoreInUsername() {
        assertDoesNotThrow(() -> customerService.createCustomer(
                customer("John Doe", "John_123@gmail.com")));
    }

    @Test
    void rejectsEmailWithUsernameLongerThanTwentyFourCharacters() {
        assertInvalidEmail("JohnJohnJohnJohnJohnJohnJohnJohnJohn@gmail.com");
    }

    @Test
    void rejectsEmailWithWhitespace() {
        assertInvalidEmail("John 123@gmail.com");
    }

    @Test
    void rejectsEmailWithoutAtSignAndDomainSeparator() {
        assertInvalidEmail("Johngmail.com");
    }

    @Test
    void acceptsEmailWithSpecialCharactersInUsername() {
        assertDoesNotThrow(() -> customerService.createCustomer(
                customer("John Doe", "John!$%@gmail.com")));
    }

    private void assertInvalidCustomerName(String name) {
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> customerService.createCustomer(customer(name)));

        assertEquals(400, exception.getStatusCode().value());
        assertEquals(
                "Customer name must contain a first and last name, each 2-50 characters, using only letters, apostrophes, or hyphens",
                exception.getReason());
    }

    private void assertInvalidEmail(String email) {
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> customerService.createCustomer(customer("John Doe", email)));

        assertEquals(400, exception.getStatusCode().value());
        assertEquals(
                "Email must have a username under 25 characters and a valid domain, with no spaces",
                exception.getReason());
    }

    private Customer customer(String username) {
        return customer(username, "alice@example.com");
    }

    private Customer customer(String username, String email) {
        Customer customer = new Customer();
        customer.setName(username);
        customer.setEmail(email);
        customer.setPassword("TestPass123!");
        return customer;
    }

    private Loan loanTestStart(BigDecimal loanValue)
    {
        Loan loan = new Loan();
        loan.setLoanId(1);
        loan.setRemainingBalance(loanValue);
        loan.setInterestRate(BigDecimal.valueOf(0.05));
        loan.setLoanTermMonths(12);
        when(loanRepository.findById(1)).thenReturn(Optional.of(loan));
        when(loanRepository.save(any(Loan.class))).thenAnswer(i->i.getArgument(0));
        return loan;
    }

    private void assertTestCaseValid(BigDecimal testValue, int loanID) {
        loanTestStart(new BigDecimal(10000));
        assertDoesNotThrow(() -> loanService.makePayment(loanID, testValue));
    }
    private void assertTestCaseInvalid(BigDecimal testValue, int loanID, String message) {
        loanTestStart(new BigDecimal(10000));
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> loanService.makePayment(loanID, testValue));
        assertEquals(400, exception.getStatusCode().value());
        assertEquals(
                message,
                exception.getReason());

    }
	private final CustomerService customerService = 
		new CustomerService(mock(CustomerRepository.class));

	@Test
	@DisplayName("TC-2-01 | P1 | Valid password")
	void tc201_validPassword(){
		assertTrue(customerService.isValidPassword("Abcdefghi1$"));
	}

	@Test
	@DisplayName("TC-2-02 | P2 | Fewer than 8 characters")
	void tc202_tooShort(){
		assertFalse(customerService.isValidPassword("Abcd1$"));
	}

	@Test
	@DisplayName("TC-2-03 | P3 | More than 20 characters")
	void tc203_tooLong(){
		assertFalse(customerService.isValidPassword("Abcdefghijklmnopqrstu1$"));
	}

	@Test
	@DisplayName("TC-2-04 | P4 | No number")
	void tc204_noNumber(){
		assertFalse(customerService.isValidPassword("Abcdefghi$"));
	}

	@Test
	@DisplayName("TC-2-05 | P5 | No special character")
	void tc205_noSpecial(){
		assertFalse(customerService.isValidPassword("Abcdefghi1"));
	}

	@Test
	@DisplayName("TC-2-06 | P6 | Contains whitespace")
	void tc206_whitespace(){
		assertFalse(customerService.isValidPassword("A bcdefghi1 $"));
	}

	@Test
	@DisplayName("TC-2-07 | P7 | No uppercase letter")
	void tc207_noUppercase(){
		assertFalse(customerService.isValidPassword("abcdefghi1$"));
	}

	@Test
	@DisplayName("TC-2-08 | P8 | No lowercase letter")
	void tc208_noLowercase(){
		assertFalse(customerService.isValidPassword("ABCDEFGHI1$"));
	}

}
