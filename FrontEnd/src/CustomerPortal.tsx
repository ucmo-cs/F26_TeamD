import {useEffect, useState} from 'react'
import './CustomerPortal.css'
import ChangeCustomerInfoPortal from './ChangeCustomerInfoPortal'
import App from './App.tsx'
import {getLoansForCustomer} from "./LoanControler/LoanService.tsx";
import type {Loan} from "./LoanControler/LoanService.tsx";
import { calculateMinimumPayment} from "./LoanControler/LoanService.tsx"
import { processPayment } from "./LoanControler/LoanService.tsx";
import { formatLoanDate} from "./LoanControler/LoanService.tsx";
import { formatPaymentFrequency } from "./LoanControler/LoanService.tsx";

type Customer = {
    customerId: number;
    name: string;
    email: string;
    phone: string | null;
};
type BankAccount = {
    bankName: string;
    routingNumber: string;
    accountNumber: string;
};
const CUSTOMER_API_URL = "http://localhost:8081/api/customers";


function CustomerLanding({customerId}: {customerId: number}) {
    const [customer, setCustomer] = useState<Customer | null>(null);
    const [bankAccount, setBankAccount] = useState<BankAccount | null>(null);
    const [bankAccountLoadError, setBankAccountLoadError] = useState("");
    const [loans, setLoans] = useState<Loan[]>([]);
    const [loanLoadError, setLoanLoadError] = useState("");
    const [customerLoadError, setCustomerLoadError] = useState("");
    const [activeSection, setActiveSection] = useState<"loans" | "information">("loans")
    const [selectedLoan, setSelectedLoan] = useState<Loan | null>(null);
    const [showPortal, setShowPortal] = useState(false)
    const [showInfoChangePortal, setShowInfoChangePortal] = useState(false);
    // bump this to re-fetch loans (e.g. after a payment)
    const [loanReloadKey, setLoanReloadKey] = useState(0);

    useEffect(() => {
        fetch(`${CUSTOMER_API_URL}/${customerId}`)
            .then((response) => {
                if (!response.ok) throw new Error("Could not load customer information");
                return response.json() as Promise<Customer>;
            })
            .then(setCustomer)
            .catch((error: unknown) => {
                setCustomerLoadError(error instanceof Error ? error.message : "Could not load customer information");
            });
    }, [customerId]);

    useEffect(() => {
        fetch(`http://localhost:8081/api/bank-accounts/customer/${customerId}`)
            .then(async (response) => {
                if (response.status === 404) return null;
                if (!response.ok) throw new Error("Could not load bank information");
                return await response.json() as BankAccount;
            })
            .then(setBankAccount)
            .catch((error: unknown) => {
                setBankAccountLoadError(error instanceof Error ? error.message : "Could not load bank information");
            });
    }, [customerId]);

    function maskNumber(value: string): string {
        return `****${value.slice(-4)}`;
    }

    useEffect(() => {
        getLoansForCustomer(customerId)
            .then((data) => {
                setLoans(data);
                setLoanLoadError("");
            })
            .catch((error: unknown) => {
                setLoanLoadError(error instanceof Error ? error.message : "Could not load loans");
            });
    }, [customerId, loanReloadKey]);
    // const [loanId, setLoanId] = useState("");
    // const [foundLoan, setFoundLoan] = useState<Loan | undefined>();
    //pre-made Loan[] set to display different methods

    // logout handler
    if (showPortal) {
        return <App />
    }
    if(showInfoChangePortal){
        return (
            <ChangeCustomerInfoPortal
            customerId={customerId}
            onBack={() => { setShowInfoChangePortal(false); setActiveSection("information"); }}
            />
        )
    }
    if (selectedLoan) {
        return (
            <LoanPayment
                loan={selectedLoan}
                onBack={() => {
                    setSelectedLoan(null);
                    setLoanReloadKey((key) => key + 1); // show the saved balance
                }}/>);
    }
    return (
            <main className="customer-shell">
                <aside className="customer-sidebar" aria-label="Customer navigation">
                    <div className="customer-sidebar-heading">Bank Portal</div>
                    <nav className="customer-nav">
                        <button type="button" className={activeSection === "loans" ? "customer-nav-button active" : "customer-nav-button"}
                                aria-current={activeSection === "loans" ? "page" : undefined} onClick={() => setActiveSection("loans")}>My Loans</button>
                        <button type="button" className={activeSection === "information" ? "customer-nav-button active" : "customer-nav-button"}
                                aria-current={activeSection === "information" ? "page" : undefined} onClick={() => setActiveSection("information")}>User Information</button>
                    </nav>
                    <button type="button" className="customer-nav-button customer-logout" onClick={() => setShowPortal(true)}>Log out</button>
                </aside>
                <div className="page customerPortalPage">
                    <p className="customerName">Welcome {customer?.name ?? "Customer"}</p>
                    {activeSection === "loans" ? <section className="customer-content">
                        <h1 className="customer-section-title">My Loans</h1>
                        {customerLoadError && <p role="alert">{customerLoadError}</p>}
                        {loanLoadError && <p role="alert">{loanLoadError}</p>}
                        {!loanLoadError && loans.filter((loan) => loan.amountRemaining > 0).length === 0 && <p>No outstanding loans.</p>}
                        <table className="loanTable">
                            <thead>
                            <tr>
                                <th>Loan Amount</th>
                                <th>Interest</th>
                                <th>Outstanding<br />Balance</th>
                                <th>Duration<br />(years)</th>
                                <th>Payment Frequency</th>
                                <th>Date Created</th>
                                <th>Action</th>
                            </tr>
                            </thead>
                            <tbody>
                            {loans.filter((loan) => loan.amountRemaining > 0).map((loan) => (
                                <tr key={loan.id}>
                                    <td>${loan.amount.toLocaleString()}</td>
                                    <td>{loan.interest}%</td>
                                    <td>${loan.amountRemaining.toLocaleString()}</td>
                                    <td>{loan.loanDurationYears}</td>
                                    <td>{formatPaymentFrequency(loan.paymentFrequency)}</td>
                                    <td>{formatLoanDate(loan.dateCreated)}</td>
                                    <td>
                                        <button className="payment" onClick={() => setSelectedLoan(loan)}>
                                            Make a Payment
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            </tbody>
                        </table>
                    </section> : <section className="userInfoPanel customer-content">
                        <h2>Customer Information</h2>
                        {customerLoadError && <p role="alert">{customerLoadError}</p>}
                        {customer && <>
                            <p>Name: {customer.name}</p>
                            <p>Email: {customer.email}</p><p>Phone: {customer.phone ?? "Not provided"}</p>
                            <div className="customer-bank-info">
                                <h3>Bank Information</h3>
                                {bankAccountLoadError && <p role="alert">{bankAccountLoadError}</p>}
                                {!bankAccountLoadError && !bankAccount && <p>No bank account connected.</p>}
                                {bankAccount && <>
                                    <p>Bank: {bankAccount.bankName}</p>
                                    <p>Account number: {maskNumber(bankAccount.accountNumber)}</p>
                                    <p>Routing number: {maskNumber(bankAccount.routingNumber)}</p>
                                </>}
                            </div>
                            <button type="button" className="customer-edit-button" onClick={() => setShowInfoChangePortal(true)}>Change user information</button>
                        </>}
                    </section>}
                </div>
            </main>
    )
}



//display page to user displaying selected loan information
function LoanPayment({ loan, onBack }: { loan: Loan; onBack: () => void }) {
    const [paymentAmount, setPaymentAmount] = useState("");
    const [paymentResult, setPaymentResult] = useState<{ oldLoan: Loan; newLoan: Loan; paymentAmount: number; }
        | null>(null);
    const [paymentError, setPaymentError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    // handler for making a payment
    async function handleMakePayment() {
        // values for amount to pay and minimum that can be paid
        const amount = Number(paymentAmount);

        setSubmitting(true);
        try {
            const newLoan = await processPayment(loan, amount);
            setPaymentResult({oldLoan: loan, newLoan, paymentAmount: amount });
            setPaymentError("")
        } catch(error) {
            setPaymentResult(null);
            setPaymentError(
                error instanceof Error ? error.message : "Payment Failed"
            );
        } finally {
            setSubmitting(false);
        }
    }

    if (paymentResult) {
        return (
            <PaymentSuccess
                oldLoan={paymentResult.oldLoan}
                newLoan={paymentResult.newLoan}
                paymentAmount={paymentResult.paymentAmount}
                onBack={onBack}/>
        );
    }

    // page before making a payment
    return (
        <main>
            <div className='page loanPage'>
                {/*Existing loan details*/}
                <LoanInfo loan = {loan} />
                <div className="customer-payment">
                    <label htmlFor="paymentAmount">Make a payment</label>
                    <div className="customer-payment-row">
                        <input
                            id="paymentAmount"
                            type="number"
                            min={calculateMinimumPayment(loan)}
                            max={loan.amountRemaining}
                            step="0.01"
                            value={paymentAmount}
                            placeholder={`Min $${calculateMinimumPayment(loan).toFixed(2)}`}
                            onChange={(event) => setPaymentAmount(event.currentTarget.value)}
                        />
                        <button
                            type="button"
                            className="customer-minimum"
                            onClick={() => setPaymentAmount(calculateMinimumPayment(loan).toFixed(2))}
                        >
                            Use minimum
                        </button>
                        <button type="button" className="payment" onClick={handleMakePayment} disabled={submitting}>
                            {submitting ? "Processing..." : "Submit Payment"}
                        </button>
                    </div>
                </div>

                {paymentError && <p role="alert" className="customer-error">{paymentError}</p>}

                <button
                    className='button back'
                    onClick={onBack}
                >Back</button>
            </div>
        </main>
    );
}

//handler for a succesful payment
function PaymentSuccess({oldLoan, newLoan, paymentAmount, onBack} :
                        { oldLoan: Loan; newLoan: Loan; paymentAmount: number; onBack: () => void; }) {
    return(
        <main>
            <h1>Payment Succesful!</h1>
            <div className="paymentSuccess">
                {/*display payment information for old and new loan*/}
                <p><span>Payment made</span><strong>${paymentAmount.toFixed(2)}</strong></p>
                <p><span>Previous balance</span><strong>${oldLoan.amountRemaining.toFixed(2)}</strong></p>
                <p><span>New balance</span><strong>${newLoan.amountRemaining.toFixed(2)}</strong></p>
                {/*button -> CustomerLanding()*/}
                <button
                    className='button'
                    onClick={onBack}>
                    Back to Menu
                </button>

            </div>
        </main>
    )
}


// Returns informational list of selected Loan
function LoanInfo({loan, onMakePayment,}: { loan: Loan; onMakePayment?: () => void; }) {
    return (

        // returns a box to be displayed
        <div className="loanBox">
            <h1>Outstanding Loan</h1>
            <p><span>Loan amount</span><strong>${loan.amount.toLocaleString()}</strong></p>
            <p><span>Interest rate</span><strong>{loan.interest}%</strong></p>
            <p><span>Amount remaining</span><strong>${loan.amountRemaining.toLocaleString()}</strong></p>
            <p><span>Loan duration</span><strong>{loan.loanDurationYears} years</strong></p>
            <p><span>Payment frequency</span><strong>{formatPaymentFrequency(loan.paymentFrequency)}</strong></p>
            <p><span>Opened</span><strong>{formatLoanDate(loan.dateCreated)}</strong></p>

            {/*Payment button for selected loan*/}
            {onMakePayment && (
                <button className="payment" onClick={onMakePayment}>
                    Make a Payment
                </button>
            )}
        </div>
    );
}


export default CustomerLanding
