// Service file for CustomerPortal.tsx


export type PaymentFrequency = "weekly" | "biweekly" | "monthly" | "unscheduled";
export function formatPaymentFrequency(frequency: PaymentFrequency): string {
    switch (frequency) {
        case "weekly": return "Weekly";
        case "biweekly": return "Bi-weekly";
        case "monthly": return "Monthly";
        default: return "Unscheduled";
    }
}

export type Loan = {
    id: number;
    customerId: number;
    amount: number;
    interest: number;
    amountRemaining: number;
    dateCreated: string;
    loanDurationYears: number;
    paymentFrequency: PaymentFrequency;
    // estimated pay-off date (YYYY-MM-DD) from the backend; only loaded for customer loans.
    // undefined = no schedule (or not loaded), "error" = backend could not calculate it
    payoffDate?: string | "error";
    // from the loan's payment schedule, if it has one
    scheduledPaymentAmount?: number;
    nextPaymentDate?: string | null;
};

// "June 1, 2030", "Not scheduled", or "Could not calculate"
export function formatPayoffDate(loan: Loan, short = false): string {
    if (loan.paymentFrequency === "unscheduled") return "Not scheduled";
    if (!loan.payoffDate || loan.payoffDate === "error") return "Could not calculate";
    return short ? formatShortDate(loan.payoffDate) : formatLoanDate(loan.payoffDate);
}

const API_URL = "http://localhost:8081/api";
type ApiLoan = {
    loanId: number;
    customer: { customerId: number};
    originalAmount: number;
    remainingBalance: number;
    interestRate: number;
    loanDate: string;
    loanTermMonths: number;
};
type ApiPaymentSchedule = {
    loan: { loanId: number };
    frequency: string;
    paymentAmount: number;
    nextPaymentDate: string | null;
};

// convert a backend loan (+ its schedule, if any) into the front-end Loan shape
function toLoan(loan: ApiLoan, schedule: ApiPaymentSchedule | undefined): Loan {
    const frequency = schedule?.frequency.toLowerCase();
    const paymentFrequency: PaymentFrequency =
        frequency === "weekly" || frequency === "biweekly" || frequency === "monthly"
            ? frequency
            : "unscheduled";

    return {
        id: loan.loanId,
        customerId: loan.customer.customerId,
        amount: Number(loan.originalAmount),
        amountRemaining: Number(loan.remainingBalance),
        interest: Number(loan.interestRate) * 100,
        dateCreated: loan.loanDate,
        loanDurationYears: loan.loanTermMonths / 12,
        paymentFrequency,
        scheduledPaymentAmount: schedule ? Number(schedule.paymentAmount) : undefined,
        nextPaymentDate: schedule?.nextPaymentDate ?? null,
    };
}

// export and return one customer's loans to front-end
// (two requests total: the customer's loans and the customer's payment schedules)
export async function getLoansForCustomer(customerId: number): Promise<Loan[]> {
    const [loanResponse, scheduleResponse] = await Promise.all([
        fetch(`${API_URL}/loans/customer/${customerId}`),
        fetch(`${API_URL}/payment-schedules/customer/${customerId}`),
    ]);
    if (!loanResponse.ok) throw new Error("Could not load loans");
    if (!scheduleResponse.ok) throw new Error("Could not load payment schedules");

    const apiLoans: ApiLoan[] = await loanResponse.json();
    const schedules: ApiPaymentSchedule[] = await scheduleResponse.json();

    const loans = apiLoans.map((loan) =>
        toLoan(loan, schedules.find((schedule) => schedule.loan.loanId === loan.loanId)));

    // one more request per scheduled loan: the backend calculates its pay-off date
    return Promise.all(loans.map(async (loan) =>
        loan.paymentFrequency === "unscheduled" ? loan : { ...loan, payoffDate: await getPayoffDate(loan.id) }));
}

// a failed request only marks that loan's date as "error"; it doesn't fail the whole list
export async function getPayoffDate(loanId: number): Promise<string | "error"> {
    try {
        const response = await fetch(`${API_URL}/payment-schedules/loan/${loanId}`);
        if (!response.ok) return "error";
        const schedule = await response.json() as { estimatedPayoffDate: string | null };
        return schedule.estimatedPayoffDate ?? "error";
    } catch {
        return "error";
    }
}



// Returns the fixed payment calculated from the original loan amount and term.
export function calculateMinimumPayment(loan: Loan): number {
    const frequency = loan.paymentFrequency;
    const paymentsPerYear = frequency === "weekly" ? 52 : frequency === "biweekly" ? 26 : 12;
    const periodicRate = loan.interest / 100 / paymentsPerYear;
    const numberOfPayments = Math.ceil(loan.loanDurationYears * 12 * paymentsPerYear / 12);

    if (numberOfPayments <= 0) return 0;

    let payment: number;
    if (periodicRate === 0) {
        payment = loan.amount / numberOfPayments;
    } else {
        const factor = (1 + periodicRate) ** numberOfPayments;
        payment = loan.amount * periodicRate * factor / (factor - 1);
    }

    // Match the backend, which rounds the minimum upward to a whole cent.
    return Math.ceil((payment - Number.EPSILON * Math.abs(payment)) * 100) / 100;
}

// Minimum MONTHLY payment (Standard Amortization Formula, 12 payments a year),
// whatever frequency the loan is scheduled at. Shown on the customer's loan view.
export function calculateMinimumMonthlyPayment(loan: Loan): number {
    return calculateMinimumPayment({ ...loan, paymentFrequency: "monthly" });
}

// ---- Payment scheduling ----
// The backend checks a scheduled amount against a minimum based on the REMAINING balance and the
// REMAINING months of the term (PaymentScheduleService / LoanCalculator). These two functions copy
// that math so the screen shows the same minimum the backend will enforce.
// (This differs from calculateMinimumPayment above, which uses the original amount and full term.)

// Whole months left on the loan, like LoanCalculator.calculateRemainingMonths. 0 = term has ended.
export function calculateRemainingMonths(loan: Loan, today: Date = new Date()): number {
    const [year, month, day] = loan.dateCreated.split("-").map(Number);
    const termMonths = Math.round(loan.loanDurationYears * 12);
    // loan date + term, keeping the day in range like Java's LocalDate.plusMonths (Jan 31 + 1 month = Feb 28/29)
    const targetMonth = month - 1 + termMonths;
    const lastDay = new Date(Date.UTC(year, targetMonth + 1, 0)).getUTCDate();
    const maturity = Date.UTC(year, targetMonth, Math.min(day, lastDay));
    const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    if (maturity <= todayUtc) return 0;
    const days = (maturity - todayUtc) / 86_400_000;
    return Math.ceil(days / (365.2425 / 12));
}

// Minimum scheduled payment for a frequency, like LoanCalculator.calculateMinimumPayment called
// with the remaining balance and remaining months. Rounded UP to the cent. null = term has ended.
export function calculateScheduleMinimum(loan: Loan, frequency: Exclude<PaymentFrequency, "unscheduled">): number | null {
    const remainingMonths = calculateRemainingMonths(loan);
    if (remainingMonths <= 0 || loan.amountRemaining <= 0) return null;
    const paymentsPerYear = frequency === "weekly" ? 52 : frequency === "biweekly" ? 26 : 12;
    const rate = loan.interest / 100 / paymentsPerYear;
    const numberOfPayments = Math.ceil(remainingMonths * paymentsPerYear / 12);
    const principal = loan.amountRemaining;
    const payment = rate === 0
        ? principal / numberOfPayments
        : principal * rate * (1 + rate) ** numberOfPayments / ((1 + rate) ** numberOfPayments - 1);
    return Math.ceil((payment - Number.EPSILON * Math.abs(payment)) * 100) / 100;
}

// today's date as "YYYY-MM-DD" (local time)
export function todayIso(today: Date = new Date()): string {
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
}

// "YYYY-MM-DD" for one payment period from today (the same default the backend uses)
export function nextPaymentDateFromToday(frequency: Exclude<PaymentFrequency, "unscheduled">, today: Date = new Date()): string {
    const next = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    if (frequency === "weekly") next.setDate(next.getDate() + 7);
    else if (frequency === "biweekly") next.setDate(next.getDate() + 14);
    else {
        // one month later, keeping the day in range (Jan 31 -> Feb 28/29)
        const day = next.getDate();
        next.setDate(1);
        next.setMonth(next.getMonth() + 1);
        next.setDate(Math.min(day, new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()));
    }
    return todayIso(next);
}

// Create the loan's schedule (POST) or change its existing one (PUT).
// The backend rejects amounts below its minimum and sends back a message we show to the customer.
export async function saveSchedule(
    loan: Loan,
    frequency: Exclude<PaymentFrequency, "unscheduled">,
    paymentAmount: number,
    nextPaymentDate: string,
): Promise<void> {
    const isNew = loan.paymentFrequency === "unscheduled";
    const body = {
        frequency: frequency.toUpperCase(), // the backend only accepts MONTHLY / BIWEEKLY / WEEKLY
        paymentAmount: Math.round(paymentAmount * 100) / 100,
        nextPaymentDate,
        ...(isNew ? { loan: { loanId: loan.id } } : {}),
    };
    const response = await fetch(
        isNew ? `${API_URL}/payment-schedules` : `${API_URL}/payment-schedules/loan/${loan.id}`,
        {
            method: isNew ? "POST" : "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
        });
    if (!response.ok) {
        const error = await response.json().catch(() => null) as { message?: string } | null;
        throw new Error(error?.message || "Could not save the payment schedule");
    }
}

// keep payment process out of front-end
// validates on the front-end first (including the minimum payment),
// then sends the payment to the backend, which subtracts it and saves the new balance
export async function processPayment(loan: Loan, amount: number): Promise<Loan> {
    validatePayment(loan, amount);

    const response = await fetch(`${API_URL}/loans/${loan.id}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            amount: Math.round(amount * 100) / 100,
            frequency: loan.paymentFrequency === "unscheduled" ? "monthly" : loan.paymentFrequency,
        }),
    });
    if (!response.ok) {
        const error = await response.json().catch(() => null) as { message?: string } | null;
        throw new Error(error?.message || "Payment failed. Please try again.");
    }

    const updated: ApiLoan = await response.json();
    return { ...loan, amountRemaining: Number(updated.remainingBalance) };
}

export async function saveLoanFrequency(loanId: number, frequency: Exclude<PaymentFrequency, "unscheduled">): Promise<void> {
    const response = await fetch(`${API_URL}/payment-schedules/loan/${loanId}/frequency`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ frequency }),
    });
    if (!response.ok) {
        const error = await response.json().catch(() => null) as { message?: string } | null;
        throw new Error(error?.message || "Could not save payment frequency");
    }
}

// throws an Error with a user-facing message if the payment isn't allowed
function validatePayment(loan: Loan, amount: number): void {
    const minimum = calculateMinimumPayment(loan);

    if (loan.amountRemaining > loan.amount) {
        throw new Error("Amount remaining cannot be greater than the original loan amount");
    }

    // check if loan is valid
    if (!validLoan(loan)) {
        throw new Error("Loan details are invalid. Please contact customer support.");
    }
    // calculate the minimum
    if (
        !Number.isFinite(amount) ||
        (amount < minimum && amount < loan.amountRemaining) ||
        amount > loan.amountRemaining) {
        throw new Error("Payment must be between the minimum and remaining balance");
    }
}


// Boolean functions to test if loan is valid
function validRemainingBalance(loan: Loan): boolean {
    if (0 < loan.amountRemaining && loan.amountRemaining <= loan.amount)
        return true;
    else {
        console.log("amountRemaining less than 0 or above loan amount")
        return false;
    }}
function validInterest(loan : Loan): boolean {
    if (loan.interest < 0) {
        console.log("Interest below zero")
        return false;
    } else if (loan.interest == 0) { //some loans have interest of 0
        console.log("Interest is zero")
        return true;
    } else return true;
}
function validLoanAmount(loan : Loan): boolean {
    if (loan.amount > 0)
        return true;
    else {
        console.log("loan amount below 0")
        return false;
    }
}
function validLoanDuration(loan : Loan): boolean {
    if (loan.loanDurationYears > 0) {
        return true;
    } else {
        console.log("loanDurationYears is invalid")
        return false;
    }
}
function isLoanPayable(loan : Loan): boolean {
    if (loan.amountRemaining > 0) {
        return true;
    } else {
        console.log("loan is not above 0")
        return false;
    }
}
export function formatLoanDate(date: string) {
    const [year, month, day] = date.split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    });
}

// "2025-01-15" -> "Jan 15, 2025" (shorter than formatLoanDate, for narrow tables)
export function formatShortDate(date: string): string {
    const [year, month, day] = date.split("-").map(Number);
    return new Date(year, month - 1, day).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
    });
}

// use all validation functions as one bool response
function validLoan(l : Loan): boolean {
    return validRemainingBalance(l) && validLoanAmount(l) && validLoanDuration(l)
        && validInterest(l) && isLoanPayable(l)
}
