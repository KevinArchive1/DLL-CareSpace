import { useState } from "react";
import { aiTools, moreAiTools } from "../../data/aiTools";
import Icon from "../../components/Icon";
import ui from "../../styles/ui.module.css";
import styles from "./public.module.css";

function ToolItem({ tool }) {
  return (
    <a
      className={styles.toolItem}
      href={tool.url}
      target="_blank"
      rel="noopener noreferrer"
    >
      {tool.logo ? (
        <img className={styles.toolLogo} src={tool.logo} alt="" width="40" height="40" />
      ) : (
        <span className={styles.toolInitial} aria-hidden="true">
          {tool.name.charAt(0)}
        </span>
      )}
      <span className={styles.toolText}>
        <span className={styles.toolName}>{tool.name}</span>
        <span className={styles.toolDesc}>{tool.description}</span>
      </span>
      <Icon name="arrow-circle-right" size={22} className={styles.toolArrow} />
    </a>
  );
}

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
    text: "Keep in touch with friends, family, and trusted people who care about you.",
  },
  {
    title: "Seek professional support when needed",
    text: "When concerns become hard to manage, reach out to a consultant or health professional.",
  },
];

const HELP_CARDS = [
  {
    icon: "shield",
    anchor: "privacy-reminder",
    title: "Privacy Reminder",
    text: "Protect your personal information. Avoid sharing sensitive details with AI tools, and keep your DLL carespace account credentials private.",
  },
  {
    icon: "chat",
    anchor: "consultant-support",
    title: "Consultant Support",
    text: "Request an appointment to meet with a consultant. Once confirmed, you can chat with them about your visit right here.",
    tone: "soft",
  },
  {
    icon: "phone",
    anchor: "emergency-support",
    title: "Emergency Support",
    text: "If you are in immediate danger or having thoughts of harming yourself, contact your local emergency services or a crisis hotline right away. DLL carespace is not an emergency service.",
    tone: "warm",
  },
];

export default function HomePage({ onOpenBooking }) {
  const [showMore, setShowMore] = useState(false);
  const visibleTools = showMore ? [...aiTools, ...moreAiTools] : aiTools;

  return (
    <>
      <section className={`${styles.hero} ${styles.anchor}`} id="home">
        <div className={ui.container}>
          <div className={styles.heroCard}>
            <Icon name="sparkle" size={24} className={styles.heroSpark} />
            <Icon name="heart" size={20} className={styles.heroHeart} />

            <div className={styles.heroCopy}>
              <span className={styles.eyebrow}>
                <Icon name="sparkle" size={14} />
                AI + You · A Healthier, Happier You
              </span>
              <h1 className={styles.heroTitle}>
                Your feelings matter.{" "}
                <span className={styles.heroTitleAccent}>Support can start here.</span>
              </h1>
              <p className={styles.heroText}>
                It&apos;s okay to use AI for emotional reflection—with balance. Explore
                helpful AI tools, and know that you can also reach out to our consultants
                for professional support.
              </p>
              <div className={styles.heroActions}>
                <a className={`${ui.btn} ${ui.btnPrimary}`} href="#ai-tools">
                  <Icon name="search" size={17} />
                  Explore AI Support Tools
                </a>
                <button
                  type="button"
                  className={`${ui.btn} ${ui.btnSecondary}`}
                  onClick={onOpenBooking}
                >
                  <Icon name="calendar" size={17} />
                  Schedule with a Consultant
                </button>
              </div>
            </div>

            <figure className={styles.heroArt}>
              <img
                src="/assets/images/hero-illustration.jpg"
                alt="Illustration of a student resting her head on her knees, with a supportive robot message, a heart and a sparkle."
                width="1392"
                height="752"
              />
            </figure>
          </div>
        </div>
      </section>

      <section className={`${styles.toolsSection} ${styles.anchor}`} id="ai-tools">
        <div className={ui.container}>
          <div className={styles.toolsBar}>
            <div className={styles.toolsHead}>
              <div className={styles.toolsIntro}>
                <img
                  className={styles.toolsRobot}
                  src="/assets/images/hero-bubble.png"
                  alt=""
                  width="58"
                  height="58"
                />
                <div>
                  <h2 className={styles.toolsTitle}>AI Support Tools</h2>
                  <p className={styles.toolsLead}>
                    Talk, reflect, and find comfort with trusted AI platforms.
                  </p>
                </div>
              </div>
              <button
                type="button"
                className={styles.moreButton}
                onClick={() => setShowMore((prev) => !prev)}
              >
                {showMore ? "Show fewer tools" : "Explore more tools"}
                <Icon name="arrow-right" size={16} />
              </button>
            </div>

            <div className={styles.toolRow}>
              {visibleTools.map((tool) => (
                <ToolItem key={tool.name} tool={tool} />
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className={styles.supportSection}>
        <div className={`${ui.container} ${styles.supportGrid}`}>
          <section
            className={`${styles.counselCard} ${styles.anchor}`}
            id="counseling"
            aria-labelledby="counseling-title"
          >
            <img
              className={styles.counselArt}
              src="/assets/images/calendar-illustration.png"
              alt="Calendar and clock illustration"
              width="180"
              height="155"
            />
            <div className={styles.counselCopy}>
              <h2 className={styles.counselTitle} id="counseling-title">
                Prefer to talk to a person?
              </h2>
              <p className={styles.counselText}>
                Connect with a DLL carespace consultant. Request a counseling session and
                receive support from someone who is there to listen.
              </p>
              <button
                type="button"
                className={`${ui.btn} ${ui.btnLight}`}
                onClick={onOpenBooking}
              >
                Request an Appointment
                <Icon name="arrow-right" size={16} />
              </button>
            </div>
          </section>

          <section
            className={`${styles.reminderCard} ${styles.anchor}`}
            id="emotional-intelligence"
            aria-labelledby="emotional-intelligence-title"
          >
            <div className={styles.reminderTop}>
              <div className={styles.reminderHead}>
                <span className={styles.iconTile} aria-hidden="true">
                  <Icon name="lightbulb" size={20} />
                </span>
                <div>
                  <span className={styles.reminderEyebrow}>Emotional Intelligence</span>
                  <h2
                    className={styles.reminderTitle}
                    id="emotional-intelligence-title"
                  >
                    A gentle reminder
                  </h2>
                </div>
              </div>
              <img
                className={styles.noteArt}
                src="/assets/images/balance-note.png"
                alt="Handwritten note: Balance is the key."
                width="130"
                height="91"
              />
            </div>
            <p className={styles.reminderText}>
              AI can help you understand your feelings, but it cannot fully understand your
              experiences as another human being can.
            </p>
            <ul className={styles.checkList}>
              {GUIDANCE.map((item) => (
                <li className={styles.checkItem} key={item.title}>
                  <Icon name="check" size={16} className={styles.checkIcon} />
                  <span>
                    <strong>{item.title}.</strong> {item.text}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </section>

      <section className={styles.helpSection}>
        <div className={`${ui.container} ${styles.helpGrid}`}>
          {HELP_CARDS.map((card) => (
            <article
              key={card.title}
              id={card.anchor}
              className={`${styles.helpCard} ${styles.anchor} ${
                card.tone === "warm" ? styles.helpCardWarm : ""
              }`}
            >
              <span className={styles.iconTile} aria-hidden="true">
                <Icon name={card.icon} size={20} />
              </span>
              <h3 className={styles.helpTitle}>{card.title}</h3>
              <p className={styles.helpText}>{card.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className={`${styles.aboutSection} ${styles.anchor}`} id="about">
        <div className={ui.container}>
          <div className={styles.aboutCard}>
            <img
              className={styles.aboutArt}
              src="/assets/images/brand-logo.png"
              alt=""
              width="72"
              height="72"
            />
            <div>
              <span className={styles.eyebrow}>
                <Icon name="lotus" size={14} />
                About DLL carespace
              </span>
              <h2 className={styles.aboutTitle}>
                A calm place to reflect, with AI and with people.
              </h2>
              <p className={styles.aboutText}>
                DLL carespace helps students check in with their feelings. Use trusted AI tools
                for daily reflection, and meet a DLL carespace consultant when you need
                professional support.
              </p>
              <div className={styles.aboutActions}>
                <a className={`${ui.btn} ${ui.btnPrimary}`} href="#counseling">
                  <Icon name="calendar" size={17} />
                  See Counseling
                </a>
                <a className={`${ui.btn} ${ui.btnSecondary}`} href="#emotional-intelligence">
                  <Icon name="lightbulb" size={17} />
                  Read the Reminder
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
