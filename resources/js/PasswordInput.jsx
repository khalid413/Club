import React, { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { t } from "./i18n";

export default function PasswordInput({ label, ...props }) {
    const id = useId();
    const [visible, setVisible] = useState(false);
    const action = t(visible ? "Hide password" : "Show password");

    return (
        <div className="password-field">
            <label htmlFor={id}>{label}</label>
            <div className="password-control">
                <input
                    {...props}
                    id={id}
                    type={visible ? "text" : "password"}
                />
                <button
                    type="button"
                    className="password-toggle"
                    aria-label={action}
                    title={action}
                    aria-controls={id}
                    aria-pressed={visible}
                    onClick={() => setVisible((current) => !current)}
                >
                    {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
            </div>
        </div>
    );
}
