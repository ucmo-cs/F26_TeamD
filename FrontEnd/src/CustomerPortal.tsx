import {Fragment, useEffect, useState, type FormEvent} from 'react'
import './CustomerPortal.css'
import ChangeCustomerInfoPortal from './ChangeCustomerInfoPortal'
import App from './App.tsx'
import LoanDetailsPage from './LoanDetailsPage.tsx'
import BankLogo from './BankLogo.tsx'
import {getLoansForCustomer} from "./LoanControler/LoanService.tsx";
import type {Loan} from "./LoanControler/LoanService.tsx";
import { calculateMinimumPayment, calculateMinimumMonthlyPayment } from "./LoanControler/LoanService.tsx"
import { processPayment } from "./LoanControler/LoanService.tsx";
import { formatLoanDate, formatShortDate } from "./LoanControler/LoanService.tsx";
import { formatPaymentFrequency, formatPayoffDate } from "./LoanControler/LoanService.tsx";
import { saveLoanFrequency, getPayoffDate } from "./LoanControler/LoanService.tsx";
import { calculateScheduleMinimum, nextPaymentDateFromToday, saveSchedule, todayIso } from "./LoanControler/LoanService.tsx";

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
    const [editingBankAccount, setEditingBankAccount] = useState(false);
    const [bankNameInput, setBankNameInput] = useState("");
    const [routingNumberInput, setRoutingNumberInput] = useState("");
    const [accountNumberInput, setAccountNumberInput] = useState("");
    const [bankAccountSaveError, setBankAccountSaveError] = useState("");
    const [savingBankAccount, setSavingBankAccount] = useState(false);
    const [loans, setLoans] = useState<Loan[]>([]);
    const [loanLoadError, setLoanLoadError] = useState("");
    const [customerLoadError, setCustomerLoadError] = useState("");
    const [activeSection, setActiveSection] = useState<"loans" | "information">("loans")
    const [selectedLoan, setSelectedLoan] = useState<Loan | null>(null);
    // the loan whose details page is open (null = show the table)
    const [viewingLoan, setViewingLoan] = useState<Loan | null>(null);
    // the loan whose Schedule Payments screen is open (null = show the table)
    const [schedulingLoan, setSchedulingLoan] = useState<Loan | null>(null);
    const [frequencyLoanId, setFrequencyLoanId] = useState<number | null>(null);
    const [chosenFrequency, setChosenFrequency] = useState<"weekly" | "biweekly" | "monthly">("monthly");
    const [frequencySaveError, setFrequencySaveError] = useState("");
    const [savingFrequency, setSavingFrequency] = useState(false);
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

    async function saveBankAccount(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setSavingBankAccount(true);
        setBankAccountSaveError("");
        try {
            const response = await fetch(`http://localhost:8081/api/bank-accounts/customer/${customerId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ bankName: bankNameInput.trim(), routingNumber: routingNumberInput, accountNumber: accountNumberInput }),
            });
            if (!response.ok) {
                const message = await response.text();
                throw new Error(message || "Could not save bank information");
            }
            setBankAccount(await response.json() as BankAccount);
            setEditingBankAccount(false);
            setRoutingNumberInput("");
            setAccountNumberInput("");
        } catch (error) {
            setBankAccountSaveError(error instanceof Error ? error.message : "Could not save bank information");
        } finally {
            setSavingBankAccount(false);
        }
    }

    // same as the table's "Make a Payment" button: unscheduled loans pick a frequency first
    function startPayment(loan: Loan) {
        if (loan.paymentFrequency === "unscheduled") {
            setChosenFrequency("monthly");
            setFrequencyLoanId(frequencyLoanId === loan.id ? null : loan.id);
        } else {
            setSelectedLoan(loan);
        }
    }

    async function continueWithFrequency(loan: Loan) {
        setSavingFrequency(true);
        setFrequencySaveError("");
        try {
            await saveLoanFrequency(loan.id, chosenFrequency);
            // the new schedule has a pay-off date now; load it for the payment screen
            setSelectedLoan({ ...loan, paymentFrequency: chosenFrequency, payoffDate: await getPayoffDate(loan.id) });
            setFrequencyLoanId(null);
            setLoanReloadKey((key) => key + 1);
        } catch (error) {
            setFrequencySaveError(error instanceof Error ? error.message : "Could not save payment frequency");
        } finally {
            setSavingFrequency(false);
        }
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
    if (schedulingLoan) {
        return (
            <SchedulePayments
                loan={schedulingLoan}
                onBack={() => setSchedulingLoan(null)}
                onSaved={() => {
                    setSchedulingLoan(null);
                    setLoanReloadKey((key) => key + 1); // show the new schedule and pay-off date
                }}/>);
    }
    if (viewingLoan) {
        return (
            <LoanDetailsPage
                loan={viewingLoan}
                customer={{name: customer?.name ?? "", email: customer?.email ?? "", phone: customer?.phone ?? null}}
                onBack={() => setViewingLoan(null)}
                actions={[
                    {label: "Make a Payment", onClick: () => { setViewingLoan(null); startPayment(viewingLoan); }},
                    {label: "Schedule Payments", onClick: () => { setViewingLoan(null); setSchedulingLoan(viewingLoan); }},
                ]}
            />
        );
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
                    <BankLogo size={40} />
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
                        <h2 className="customer-section-title">Your Loans</h2>
                        {customerLoadError && <p role="alert">{customerLoadError}</p>}
                        {loanLoadError && <p role="alert">{loanLoadError}</p>}
                        {!loanLoadError && loans.filter((loan) => loan.amountRemaining > 0).length === 0 && <p>No outstanding loans.</p>}
                        <div className="customerTableWrap">
                        <table className="loanTable">
                            <thead>
                            <tr>
                                <th>Loan Amount</th>
                                <th>Interest</th>
                                <th>Outstanding<br />Balance</th>
                                <th>Duration<br />(years)</th>
                                <th>Payment Frequency</th>
                                <th>Date Created</th>
                                <th>Pay-off Date</th>
                                <th>Min. Monthly<br />Payment</th>
                                <th>Action</th>
                            </tr>
                            </thead>
                            <tbody>
                            {loans.filter((loan) => loan.amountRemaining > 0).map((loan) => (
                                <Fragment key={loan.id}>
                                <tr
                                    className="adminLoanRow"
                                    tabIndex={0}
                                    aria-label={`Loan of $${loan.amount.toLocaleString()} opened ${formatShortDate(loan.dateCreated)}. Open loan details`}
                                    onClick={(event) => {
                                        if ((event.target as HTMLElement).closest("button")) return;
                                        setViewingLoan(loan);
                                    }}
                                    onKeyDown={(event) => {
                                        if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
                                        event.preventDefault();
                                        setViewingLoan(loan);
                                    }}>
                                    <td>${loan.amount.toLocaleString()}</td>
                                    <td>{loan.interest}%</td>
                                    <td>${loan.amountRemaining.toLocaleString()}</td>
                                    <td>{loan.loanDurationYears}</td>
                                    <td>{formatPaymentFrequency(loan.paymentFrequency)}</td>
                                    <td>{formatShortDate(loan.dateCreated)}</td>
                                    <td>{formatPayoffDate(loan, true)}</td>
                                    <td>${calculateMinimumMonthlyPayment(loan).toFixed(2)}</td>
                                    <td className="loan-actions">
                                        <button className="payment" onClick={() => startPayment(loan)}>
                                            Make a Payment
                                        </button>
                                        <button className="payment" onClick={() => setSchedulingLoan(loan)}>
                                            Schedule
                                        </button>
                                    </td>
                                </tr>
                                {frequencyLoanId === loan.id && <tr className="loan-frequency-row"><td colSpan={9}>
                                    <div className="loan-frequency-picker">
                                        <label htmlFor={`frequency-${loan.id}`}>Choose payment frequency</label>
                                        <select id={`frequency-${loan.id}`} value={chosenFrequency} onChange={(event) => setChosenFrequency(event.currentTarget.value as typeof chosenFrequency)}>
                                            <option value="weekly">Weekly</option><option value="biweekly">Bi-weekly</option><option value="monthly">Monthly</option>
                                        </select>
                                        {frequencySaveError && <p role="alert">{frequencySaveError}</p>}
                                        <button type="button" className="payment" disabled={savingFrequency} onClick={() => continueWithFrequency(loan)}>{savingFrequency ? "Saving..." : "Continue to payment"}</button>
                                        <button type="button" onClick={() => setFrequencyLoanId(null)}>Cancel</button>
                                    </div>
                                </td></tr>}
                                </Fragment>
                            ))}
                            </tbody>
                        </table>
                        </div>
                    </section> : <section className="userInfoPanel customer-content">
                        <h2>Customer Information</h2>
                        {customerLoadError && <p role="alert">{customerLoadError}</p>}
                        {customer && <>
                            <p>Name: {customer.name}</p>
                            <p>Email: {customer.email}</p><p>Phone: {customer.phone ?? "Not provided"}</p>
                            <button type="button" className="customer-edit-button" onClick={() => setShowInfoChangePortal(true)}>Change user information</button>
                            <div className="customer-bank-info">
                                <h3>Bank Information</h3>
                                {bankAccountLoadError && <p role="alert">{bankAccountLoadError}</p>}
                                {!bankAccountLoadError && !bankAccount && !editingBankAccount && <p>No bank account connected.</p>}
                                {bankAccount && !editingBankAccount && <>
                                    <p>Bank: {bankAccount.bankName}</p>
                                    <p>Account number: {maskNumber(bankAccount.accountNumber)}</p>
                                    <p>Routing number: {maskNumber(bankAccount.routingNumber)}</p>
                                </>}
                                {editingBankAccount && <form className="customer-bank-form" onSubmit={saveBankAccount}>
                                    <label>Bank name<input value={bankNameInput} onChange={(event) => setBankNameInput(event.currentTarget.value)} required maxLength={100} /></label>
                                    <label>Routing number<input inputMode="numeric" pattern="[0-9]{9}" maxLength={9} value={routingNumberInput} onChange={(event) => setRoutingNumberInput(event.currentTarget.value)} placeholder={bankAccount ? "Enter new 9-digit routing number" : "9 digits"} required /></label>
                                    <label>Account number<input inputMode="numeric" pattern="[0-9]{4,17}" maxLength={17} value={accountNumberInput} onChange={(event) => setAccountNumberInput(event.currentTarget.value)} placeholder={bankAccount ? "Enter new account number" : "4–17 digits"} required /></label>
                                    {bankAccount && <p>For security, enter the routing and account numbers again to replace them.</p>}
                                    {bankAccountSaveError && <p role="alert">{bankAccountSaveError}</p>}
                                    <button type="submit" disabled={savingBankAccount}>{savingBankAccount ? "Saving…" : "Save bank information"}</button>
                                    <button type="button" onClick={() => { setEditingBankAccount(false); setBankAccountSaveError(""); }}>Cancel</button>
                                </form>}
                            </div>
                            {!editingBankAccount && <button type="button" className="customer-edit-button" onClick={() => { setBankNameInput(bankAccount?.bankName ?? ""); setEditingBankAccount(true); }}> {bankAccount ? "Change bank information" : "Add bank information"}</button>}
                        </>}
                    </section>}
                </div>
            </main>
    )
}

type ScheduleFrequency = "weekly" | "biweekly" | "monthly";

// Monthly payments are limited to days 1-28 so every month has that date.
const LAST_MONTHLY_DAY = 28;

function parseIsoDate(date: string): Date {
    const [year, month, day] = date.split("-").map(Number);
    return new Date(year, month - 1, day);
}

// move a monthly default like the 30th back to the 28th
function clampMonthlyDay(date: string): string {
    const parsed = parseIsoDate(date);
    if (parsed.getDate() > LAST_MONTHLY_DAY) parsed.setDate(LAST_MONTHLY_DAY);
    return todayIso(parsed);
}

// null when the date is OK, otherwise a message to show (same rules the backend checks)
function validateScheduleDate(date: string, frequency: ScheduleFrequency): string | null {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "Choose a date for the first payment.";
    if (date < todayIso()) return "The first payment date can't be in the past.";
    if (frequency === "monthly" && parseIsoDate(date).getDate() > LAST_MONTHLY_DAY)
        return `Monthly payments must be on day 1-${LAST_MONTHLY_DAY} so the date exists every month.`;
    return null;
}

function ordinal(day: number): string {
    const suffix = day % 100 >= 11 && day % 100 <= 13 ? "th"
        : day % 10 === 1 ? "st" : day % 10 === 2 ? "nd" : day % 10 === 3 ? "rd" : "th";
    return `${day}${suffix}`;
}

// "Repeats on the 15th of every month" / "Repeats every Friday" / "Repeats every other Friday"
function describeRecurrence(date: string, frequency: ScheduleFrequency): string {
    const parsed = parseIsoDate(date);
    const weekday = parsed.toLocaleDateString(undefined, { weekday: "long" });
    const first = formatLoanDate(date);
    if (frequency === "monthly") return `Repeats on the ${ordinal(parsed.getDate())} of every month, starting ${first}.`;
    if (frequency === "biweekly") return `Repeats every other ${weekday}, starting ${first}.`;
    return `Repeats every ${weekday}, starting ${first}.`;
}

// Screen for creating or changing a loan's automatic payment schedule.
// Shows the minimum for the chosen frequency (the same minimum the backend enforces).
function SchedulePayments({ loan, onBack, onSaved }: { loan: Loan; onBack: () => void; onSaved: () => void }) {
    const isNew = loan.paymentFrequency === "unscheduled";
    const [frequency, setFrequency] = useState<ScheduleFrequency>(isNew ? "monthly" : loan.paymentFrequency as ScheduleFrequency);
    const minimum = calculateScheduleMinimum(loan, frequency);
    // start with the current scheduled amount, or the minimum for a new schedule
    const [amount, setAmount] = useState(() =>
        (loan.scheduledPaymentAmount ?? calculateScheduleMinimum(loan, frequency) ?? 0).toFixed(2));
    // first payment date: the schedule repeats on this date (monthly) or this weekday (weekly / bi-weekly).
    // Starts at the current next payment date if it hasn't passed, otherwise one period from today.
    const [startDate, setStartDate] = useState(() =>
        !isNew && loan.nextPaymentDate && loan.nextPaymentDate >= todayIso()
            ? loan.nextPaymentDate
            : clampMonthlyDay(nextPaymentDateFromToday(frequency)));
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    async function handleSave(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError("");
        const value = Number(amount);
        if (minimum === null) {
            setError("This loan's term has ended, so payments can't be scheduled.");
            return;
        }
        if (!Number.isFinite(value) || value < minimum) {
            setError(`Payment must be at least $${minimum.toFixed(2)}`);
            return;
        }
        if (value > loan.amountRemaining) {
            setError(`Payment can't be more than the remaining balance of $${loan.amountRemaining.toFixed(2)}`);
            return;
        }
        if (!/^\d+(\.\d{1,2})?$/.test(amount.trim())) {
            setError("Payment can have at most 2 decimal places");
            return;
        }

        const dateError = validateScheduleDate(startDate, frequency);
        if (dateError) {
            setError(dateError);
            return;
        }

        setSaving(true);
        try {
            await saveSchedule(loan, frequency, value, startDate);
            onSaved();
        } catch (saveError) {
            setError(saveError instanceof Error ? saveError.message : "Could not save the payment schedule");
        } finally {
            setSaving(false);
        }
    }

    return (
        <main>
            <div className="page loanPage">
                <LoanInfo loan={loan} />

                <form className="customer-payment schedule-form" onSubmit={handleSave}>
                    <h2>{isNew ? "Set up automatic payments" : "Change automatic payments"}</h2>

                    <label htmlFor="scheduleFrequency">How often</label>
                    <select id="scheduleFrequency" value={frequency}
                            onChange={(event) => setFrequency(event.currentTarget.value as ScheduleFrequency)}>
                        <option value="monthly">Monthly</option>
                        <option value="biweekly">Bi-weekly (every 2 weeks)</option>
                        <option value="weekly">Weekly</option>
                    </select>

                    <p className="schedule-minimum">
                        {minimum === null
                            ? "This loan's term has ended, so payments can't be scheduled."
                            : <>Minimum {formatPaymentFrequency(frequency).toLowerCase()} payment: <strong>${minimum.toFixed(2)}</strong></>}
                    </p>

                    <label htmlFor="scheduleStartDate">
                        {frequency === "monthly" ? "Payment date (first payment)" : "Payment day (first payment)"}
                    </label>
                    <input
                        id="scheduleStartDate"
                        type="date"
                        min={todayIso()}
                        required
                        value={startDate}
                        onChange={(event) => setStartDate(event.currentTarget.value)}
                    />
                    <p className="schedule-minimum">
                        {validateScheduleDate(startDate, frequency) ?? describeRecurrence(startDate, frequency)}
                    </p>

                    <label htmlFor="scheduleAmount">Payment amount</label>
                    <div className="customer-payment-row">
                        <input
                            id="scheduleAmount"
                            type="number"
                            min={minimum ?? undefined}
                            max={loan.amountRemaining}
                            step="0.01"
                            required
                            value={amount}
                            onChange={(event) => setAmount(event.currentTarget.value)}
                        />
                        <button type="button" className="customer-minimum" disabled={minimum === null}
                                onClick={() => minimum !== null && setAmount(minimum.toFixed(2))}>
                            Use minimum
                        </button>
                        <button type="submit" className="payment" disabled={saving || minimum === null}>
                            {saving ? "Saving..." : "Save schedule"}
                        </button>
                    </div>
                </form>

                {error && <p role="alert" className="customer-error">{error}</p>}

                <button className="button back" onClick={onBack}>Back</button>
            </div>
        </main>
    );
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
            <p><span>Estimated pay-off date</span><strong>{formatPayoffDate(loan)}</strong></p>
            <p><span>Minimum monthly payment</span><strong>${calculateMinimumMonthlyPayment(loan).toFixed(2)}</strong></p>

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
