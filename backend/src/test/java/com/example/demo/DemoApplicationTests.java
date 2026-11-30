package com.example.demo;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import org.junit.jupiter.api.DisplayName;
import com.example.demo.repository.CustomerRepository;
import com.example.demo.service.CustomerService;


@SpringBootTest
class DemoApplicationTests {

	@Test
	void contextLoads() {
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
