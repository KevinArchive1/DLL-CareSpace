import { useState } from "react";
import { aiTools, moreAiTools } from "../../data/aiTools";
import ui from "../../styles/ui.module.css";
import styles from "./public.module.css";

function ToolCard({ tool }) {
  return (
    <a
      className={styles.toolCard}
      href={tool.url}
      target="_blank"
      rel="noopener noreferrer"
    >
      <div className={styles.toolTop}>
        <span className={styles.toolInitial} aria-hidden="true">
          {tool.name.charAt(0)}
        </span>
        <span className={styles.toolTag}>{tool.tag}</span>
      </div>
      <h3 className={styles.toolName}>{tool.name}</h3>
      <p className={styles.toolDesc}>{tool.description}</p>
      <span className={styles.toolLink}>Visit website ↗</span>
    </a>
  );
}

const STEPS = [
  {
    title: "Choose a date & preferred time",
    text: "Pick a consultant and the time you plan to visit the office.",
  },
  {
    title: "Consultant confirms",
    text: "Your request is reviewed and confirmed by the consultant.",
  },
  {
    title: "Chat & meet",
    text: "Once confirmed, message your consultant and attend your visit.",
  },
];

const GUIDANCE = [
  {
    title: "Use AI to reflect, not to depend on",
    text: "AI tools can help you put feelings into words, but they cannot replace human understanding.",
  },
  {
    title: "Protect your personal information",
    text: "Avoid sharing sensitive details, passwords, or identifying information with AI platforms.",
  },
  {
    title: "Stay connected to real people",
    text: "Maintain connections with friends, family, and trusted people who care about you.",
  },
  {
    title: "Seek professional support when needed",
    text: "When emotional concerns become difficult to manage, reach out to a consultant or health professional.",
  },
];

export default function HomePage({ onOpenBooking }) {
  const [showMore, setShowMore] = useState(false);
  const visibleTools = showMore ? [...aiTools, ...moreAiTools] : aiTools;

  return (
    <>
      <section className={styles.hero} id="home">
        <div className={`${ui.container} ${styles.heroGrid}`}>
          <div>
            <span className={styles.eyebrow}>Mindful Balance · Student Support</span>
            <h1 className={styles.heroTitle}>
              Your feelings matter.{" "}
              <span className={styles.heroTitleAccent}>Support can start here.</span>
            </h1>
            <p className={styles.heroText}>
              It&apos;s okay to use AI for emotional reflection—with balance. Explore helpful
              AI tools, and know that you can also reach out to our consultants for
              professional support.
            </p>
            <div className={styles.heroActions}>
              <a className={`${ui.btn} ${ui.btnPrimary}`} href="#ai-tools">
                Explore AI Support Tools
              </a>
              <button
                type="button"
                className={`${ui.btn} ${ui.btnSecondary}`}
                onClick={onOpenBooking}
              >
                Schedule with a Consultant
              </button>
            </div>
          </div>

          <aside className={styles.heroPanel} aria-label="Two kinds of support">
            <p className={styles.heroPanelTitle}>Support that fits your moment</p>
            <div className={styles.balanceRow}>
              <div>
                <div className={styles.balanceLabel}>AI Support Tools</div>
                <div className={styles.balanceSub}>Reflect, journal, and explore at your pace</div>
              </div>
              <span className={styles.balanceIcon} aria-hidden="true">AI</span>
            </div>
            <div className={`${styles.balanceRow} ${styles.balanceRowWarm}`}>
              <div>
                <div className={styles.balanceLabel}>Consultant Care</div>
                <div className={styles.balanceSub}>Talk with a person who listens</div>
              </div>
              <span className={styles.balanceIcon} aria-hidden="true">♥</span>
            </div>
            <p className={styles.heroPanelNote}>
              Use AI to reflect, not to depend on. Human support is always here when you need it.
            </p>
          </aside>
        </div>
      </section>

      <section className={`${styles.section} ${styles.sectionAlt}`} id="ai-tools">
        <div className={ui.container}>
          <div className={styles.sectionHead}>
            <h2 className={styles.sectionTitle}>AI Support Tools</h2>
            <p className={styles.sectionLead}>
              Talk, reflect, and find comfort with trusted AI platforms.
            </p>
          </div>
          <div className={styles.cardGrid}>
            {visibleTools.map((tool) => (
              <ToolCard key={tool.name} tool={tool} />
            ))}
          </div>
          <div className={styles.sectionActions}>
            <button
              type="button"
              className={`${ui.btn} ${ui.btnSecondary}`}
              onClick={() => setShowMore((prev) => !prev)}
            >
              {showMore ? "Show Fewer Tools" : "Explore More Tools"}
            </button>
          </div>
        </div>
      </section>

      <section className={styles.section} id="counseling">
        <div className={ui.container}>
          <div className={styles.supportBanner}>
            <div>
              <h2>Prefer to talk to a person?</h2>
              <p>
                Connect with a DLL carespace consultant. Request a counseling session and
                receive support from someone who is there to listen.
              </p>
            </div>
            <div className={styles.bannerActions}>
              <button
                type="button"
                className={`${ui.btn} ${ui.btnLight}`}
                onClick={onOpenBooking}
              >
                Connect with a Consultant
              </button>
              <button
                type="button"
                className={`${ui.btn} ${ui.btnOutlineLight}`}
                onClick={onOpenBooking}
              >
                Book a Counseling Session
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className={`${styles.section} ${styles.sectionAlt}`} id="appointment">
        <div className={ui.container}>
          <div className={styles.sectionHead}>
            <span className={styles.eyebrow}>A gentle reminder</span>
            <h2 className={styles.sectionTitle}>Request an appointment</h2>
            <p className={styles.sectionLead}>
              Choose a date and preferred time to request a student counseling appointment.
              The consultant will confirm your schedule.
            </p>
          </div>

          <div className={styles.steps}>
            {STEPS.map((step, index) => (
              <div className={styles.stepCard} key={step.title}>
                <div className={styles.stepNumber}>{index + 1}</div>
                <h3 className={styles.stepTitle}>{step.title}</h3>
                <p className={styles.stepText}>{step.text}</p>
              </div>
            ))}
          </div>

          <div className={styles.reminderBox}>
            <div>
              <h3 className={styles.reminderTitle}>You deserve support, online and offline.</h3>
              <p className={styles.reminderText}>
                AI can help you understand your feelings, but it cannot fully understand your
                experiences as another human being can.
              </p>
            </div>
            <button
              type="button"
              className={`${ui.btn} ${ui.btnPrimary}`}
              onClick={onOpenBooking}
            >
              Request an Appointment
            </button>
          </div>
        </div>
      </section>

      <section
        className={`${styles.section} ${styles.sectionCream}`}
        id="emotional-intelligence"
      >
        <div className={ui.container}>
          <div className={styles.sectionHead}>
            <h2 className={styles.sectionTitle}>Emotional Intelligence &amp; Digital Balance</h2>
            <p className={styles.sectionLead}>
              Simple habits for using AI safely while caring for your wellbeing.
            </p>
          </div>
          <div className={styles.guidanceGrid}>
            {GUIDANCE.map((item, index) => (
              <div className={styles.guidanceCard} key={item.title}>
                <span className={styles.guidanceBadge} aria-hidden="true">
                  {index + 1}
                </span>
                <div>
                  <h3 className={styles.guidanceTitle}>{item.title}</h3>
                  <p className={styles.guidanceText}>{item.text}</p>
                </div>
              </div>
            ))}
          </div>
          <div className={styles.balanceCallout}>
            A balanced approach: let AI help you reflect, then reach out to trusted people or
            a consultant when you need real human support.
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <div className={ui.container}>
          <div className={styles.helpGrid}>
            <div className={styles.helpCard}>
              <h3 className={styles.helpTitle}>Privacy Reminder</h3>
              <p className={styles.helpText}>
                Protect your personal information. Avoid sharing sensitive details with AI
                tools, and keep your DLL carespace account credentials private.
              </p>
            </div>
            <div className={styles.helpCard}>
              <h3 className={styles.helpTitle}>Consultant Support</h3>
              <p className={styles.helpText}>
                Request an appointment to meet with a consultant. Once confirmed, you can
                chat with them about your visit right here.
              </p>
            </div>
            <div className={`${styles.helpCard} ${styles.helpCardAlert}`}>
              <h3 className={styles.helpTitle}>Emergency Support</h3>
              <p className={styles.helpText}>
                If you are in immediate danger or having thoughts of harming yourself,
                contact your local emergency services or a crisis hotline right away.
                DLL carespace is not an emergency service.
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
