import {useEffect, useState} from "react"
import "./CustomerPortal.css"
import "./AdminPortal.css"
import {
    calculateMinimumMonthlyPayment,
    calculateMinimumPayment,
    formatLoanDate,
    formatPaymentFrequency,
    type Loan,
} from "./LoanControler/LoanService.tsx";

type BankAccount = {
    bankName: string;
    routingNumber: string;
    accountNumber: string;
};

// a customer's bank account: loaded, none on file (null), or failed to load
type BankAccountState = BankAccount | null | "error";

export type LoanDetailsCustomer = {
    name: string;
    email: string;
    phone: string | null;
};

export type LoanDetailsAction = {
    label: string;
    onClick: () => void;
};

function maskNumber(value: string): string {
    return `****${value.slice(-4)}`;
}

// Page dedicated to one loan. Used by the admin portal (click a row in the unpaid-loans table)
// and the customer portal (click a row in "Your Loans").
function LoanDetailsPage({loan, customer, onBack, actions = []}: {
    loan: Loan;
    customer: LoanDetailsCustomer;
    onBack: () => void;
    actions?: LoanDetailsAction[];
}) {
    // undefined = still loading
    const [bankAccount, setBankAccount] = useState<BankAccountState | undefined>(undefined)

    useEffect(() => {
        fetch(`http://localhost:8081/api/bank-accounts/customer/${loan.customerId}`)
            .then(async (response) => {
                if (response.status === 404) return null;
                if (!response.ok) throw new Error("Could not load bank information");
                return await response.json() as BankAccount;
            })
            .then(setBankAccount)
            .catch(() => setBankAccount("error"));
    }, [loan.customerId]);

    // pay-off date calculated by the backend from the loan's schedule
    // undefined = loading, null = no date returned, "error" = backend could not calculate it
    const scheduledPaymentAmount = loan.scheduledPaymentAmount ?? null
    const hasSchedule = scheduledPaymentAmount !== null
    const [payoffDate, setPayoffDate] = useState<string | null | "error" | undefined>(undefined)

    useEffect(() => {
        if (!hasSchedule) return;
        fetch(`http://localhost:8081/api/payment-schedules/loan/${loan.id}`)
            .then(async (response) => {
                if (!response.ok) throw new Error("Could not calculate pay-off date");
                const schedule = await response.json() as { estimatedPayoffDate: string | null };
                return schedule.estimatedPayoffDate;
            })
            .then(setPayoffDate)
            .catch(() => setPayoffDate("error"));
    }, [loan.id, hasSchedule]);

    const frequencyLabel = formatPaymentFrequency(loan.paymentFrequency).toLowerCase();

    return (
        <main>
            <div className="page loanPage">
                <div className="loanBox adminLoanDetailsBox">
                    <h1>Loan Details</h1>

                    <h2>Loan</h2>
                    <p><span>Loan ID</span><strong>{loan.id}</strong></p>
                    <p><span>Date opened</span><strong>{formatLoanDate(loan.dateCreated)}</strong></p>
                    <p><span>Original amount</span><strong>${loan.amount.toLocaleString()}</strong></p>
                    <p><span>Outstanding balance</span><strong>${loan.amountRemaining.toLocaleString()}</strong></p>
                    <p><span>Interest rate</span><strong>{loan.interest}%</strong></p>
                    <p><span>Loan duration</span><strong>{loan.loanDurationYears} years</strong></p>
                    <p><span>Minimum monthly payment</span><strong>${calculateMinimumMonthlyPayment(loan).toFixed(2)}</strong></p>
                    {(loan.paymentFrequency === "weekly" || loan.paymentFrequency === "biweekly") &&
                        <p><span>Minimum {frequencyLabel} payment</span><strong>${calculateMinimumPayment(loan).toFixed(2)}</strong></p>}

                    <h2>Customer</h2>
                    <p><span>Name</span><strong>{customer.name}</strong></p>
                    <p><span>Email</span><strong>{customer.email}</strong></p>
                    <p><span>Phone</span><strong>{customer.phone ?? "Not provided"}</strong></p>

                    <h2>Automatic payments</h2>
                    {scheduledPaymentAmount === null
                        ? <>
                            <p><span>Scheduled payment</span><strong>None scheduled</strong></p>
                            <p><span>Estimated pay-off date</span><strong>Set up automatic payments to calculate</strong></p>
                        </>
                        : <>
                            <p><span>Scheduled payment</span><strong>${scheduledPaymentAmount.toFixed(2)} {frequencyLabel}</strong></p>
                            <p><span>Next payment date</span><strong>{loan.nextPaymentDate ? formatLoanDate(loan.nextPaymentDate) : "Not set"}</strong></p>
                            <p><span>Estimated pay-off date</span><strong>{
                                payoffDate === undefined ? "Calculating..."
                                    : payoffDate === "error" || payoffDate === null ? "Could not calculate"
                                        : formatLoanDate(payoffDate)
                            }</strong></p>
                        </>}

                    <h2>Bank account</h2>
                    {bankAccount === undefined && <p><span>Bank</span><strong>Loading...</strong></p>}
                    {bankAccount === "error" && <p><span>Bank</span><strong>Could not load bank information</strong></p>}
                    {bankAccount === null && <p><span>Bank</span><strong>No bank account on file</strong></p>}
                    {bankAccount && bankAccount !== "error" && <>
                        <p><span>Bank</span><strong>{bankAccount.bankName}</strong></p>
                        <p><span>Account number</span><strong>{maskNumber(bankAccount.accountNumber)}</strong></p>
                        <p><span>Routing number</span><strong>{maskNumber(bankAccount.routingNumber)}</strong></p>
                    </>}
                </div>

                {actions.length > 0 && (
                    <div className="adminLoanDetailsActions">
                        {actions.map((action) => (
                            <button key={action.label} type="button" className="button adminNewLoan" onClick={action.onClick}>
                                {action.label}
                            </button>
                        ))}
                    </div>
                )}

                {/* same top-right Back button as the Pay screen */}
                <button type="button" className="button back" onClick={onBack}>Back</button>
            </div>
        </main>
    )
}

export default LoanDetailsPage
