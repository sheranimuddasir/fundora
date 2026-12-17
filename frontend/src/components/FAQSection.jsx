import { ChevronDown } from "lucide-react";
import { useState } from "react";

export function FAQSection({ faqs = [] }) {
  const [open, setOpen] = useState(0);
  if (!faqs.length) return null;

  return (
    <section className="faq-section" id="faq">
      <div className="section-heading section-heading--compact">
        <div>
          <h2>Frequently asked questions</h2>
        </div>
      </div>
      <div className="faq-list">
        {faqs.map((faq, index) => {
          const isOpen = open === index;
          return (
            <div className={`faq-item ${isOpen ? "is-open" : ""}`} key={`${faq.question}-${index}`}>
              <button
                type="button"
                className="faq-item__question"
                onClick={() => setOpen(isOpen ? -1 : index)}
                aria-expanded={isOpen}
              >
                <span>{faq.question}</span>
                <ChevronDown size={18} />
              </button>
              {isOpen && <div className="faq-item__answer">{faq.answer}</div>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
