import "./BankLogo.css"

// Made-up bank brand for the demo. Change the name here to rebrand every page.
export const BANK_NAME = "Harborlight";
export const BANK_SUFFIX = "Bank";

// Emblem: a lighthouse standing inside a bank's pediment, in the app's gold accent.
function BankEmblem({size}: {size: number}) {
    return (
        <svg className="bank-logo-emblem" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
            <rect x="1" y="1" width="46" height="46" rx="11" fill="#13261f" stroke="#e6b450" strokeWidth="2" />
            {/* pediment */}
            <path d="M8 19 L24 9 L40 19 Z" fill="#e6b450" />
            {/* light beams */}
            <path d="M24 16.5 L9 13 L9 16 Z M24 16.5 L39 13 L39 16 Z" fill="#e6b450" opacity="0.35" />
            {/* lighthouse */}
            <path d="M21 21 H27 L28.5 37 H19.5 Z" fill="#f4f1e8" />
            <rect x="20" y="26" width="8" height="2.5" fill="#e6b450" />
            <rect x="19.6" y="31.5" width="8.8" height="2.5" fill="#e6b450" />
            {/* base / steps */}
            <rect x="10" y="37" width="28" height="3" rx="1" fill="#e6b450" />
        </svg>
    )
}

// Emblem + "HARBORLIGHT BANK" wordmark.
function BankLogo({size = 40, className = ""}: {size?: number; className?: string}) {
    return (
        <div className={`bank-logo ${className}`} role="img" aria-label={`${BANK_NAME} ${BANK_SUFFIX}`}>
            <BankEmblem size={size} />
            <span className="bank-logo-wordmark" style={{fontSize: size * 0.42}}>
                <span className="bank-logo-name">{BANK_NAME}</span>
                <span className="bank-logo-suffix">{BANK_SUFFIX}</span>
            </span>
        </div>
    )
}

export default BankLogo
