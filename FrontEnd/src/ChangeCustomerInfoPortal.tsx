import './CustomerPortal.css'
import {useState, useEffect, type FormEvent, type ChangeEvent} from 'react'
const API_BASE = "http://localhost:8081";
type Props = {
    customerId: number;
    onBack: () => void;
};
function ChangeCustomerInfoPortal({customerId, onBack}: Props) {
    const[status, setStatus] = useState("");
    const[showPassword, setShowPassword] = useState(false);
    const [form, setForm] = useState({
        name: "",
        email: "",
        phone: "",
        password: "",
    });

    const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
        const { name, value} = e.target;
        setForm((prev) => ({ ...prev, [name]: value}));
    };

    useEffect(() => {
        fetch(`${API_BASE}/api/customers/${customerId}`)
        .then((res) => (res.ok ? res.json() : Promise.reject()))
        .then((data) =>
            setForm((prev) => ({
                ...prev,
                name: data.name ?? "",
                email: data.email ?? "",
                phone: data.phone ?? "",
            }))
        )
        .catch(() => setStatus("Could not load your current information."));
    }, [customerId]);

    const handleSubmit = async (e:FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        console.log("form at submit:", form);
        setStatus("Saving...");

        const body: Record<string, string> = {
            name: form.name,
            email: form.email,
            phone: form.phone,
        };
        if(form.password){
            body.password = form.password;
        }
        console.log("body being sent:", body);

        try{
            const response = await fetch(`${API_BASE}/api/customers/${customerId}` , {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
            });

            if (!response.ok) {
                let message = "Update failed. PLease try again.";
                try{
                    const err = await response.json();
                    if(err.message) message = err.message;
                } catch {

                }
                setStatus(message || "Update failed. Please try again.");
                return;
            }

            setStatus("Profile updates successfully.")
            setForm((prev) => ({ ...prev, password:""}));
        } catch {
            setStatus("Could not reach the server.");
        }
    };

    return(
        
        <main className ="page customer-info-page">
            <button type="button" className="back" onClick={onBack}>
                Back
            </button>
            <section className="customer-info-card" aria-labelledby="profile-title">
                <h1 id="profile-title">Update Profile</h1>
                <p className="customer-info-intro">
                    Keep your contact information current.
                </p>

                <form className="customer-info-form" onSubmit={handleSubmit}>
                    <label htmlFor="customer-name">Customer Name</label>
                    <input
                        id="customer-name"
                        name="name"
                        type="text"
                        autoComplete="name"
                        placeholder="Your name"
                        value={form.name}
                        onChange={handleChange}
                        required
                    />

                    <label htmlFor="customer-email">Email Address</label>
                    <input
                        id="customer-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={form.email}
                        onChange={handleChange}
                        required
                    />

                    <label htmlFor="customer-phone">Phone Number</label>
                    <input
                        id="customer-phone"
                        name="phone"
                        type="tel"
                        autoComplete="tel"
                        placeholder="(123)-456-7890"
                        value={form.phone}
                        onChange={handleChange}
                        required
                    />

                    <label htmlFor="customer-password">Password</label>
                    <div className="password-field">
                        <input
                            id="customer-password"
                            name="password"
                            type={showPassword ? "text" : "password"}
                            autoComplete="new-password"
                            placeholder="password(optional)"
                            value={form.password}
                            onChange={handleChange}
                        />
                        <button
                            type="button"
                            className="password-reveal"
                            aria-label="Hold to show password"
                            onPointerDown={() => setShowPassword(true)}
                            onPointerUp={() => setShowPassword(false)}
                            onPointerLeave={() => setShowPassword(false)}
                            onPointerCancel={() => setShowPassword(false)}
                            onContextMenu={(e) => e.preventDefault()}
                        >
                            👁️
                        </button>
                    </div>
                    
                    

                    <div className="customer-info-actions">
                        <button className="customer-info-submit" type="submit">
                            Update Profile
                        </button>
                        <button
                            className="customer-info-cancel"
                            type="button"
                            onClick={onBack}
                        >
                            Cancel
                        </button>
                    </div>

                    <p className="customer-info-status" role="status" aria-live="polite">
                        {status}
                    </p>
                </form>
            </section>
        </main>
    )
    
}

export default ChangeCustomerInfoPortal