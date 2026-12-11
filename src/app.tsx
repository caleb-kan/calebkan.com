import { faGithub, faLinkedinIn } from "@fortawesome/free-brands-svg-icons";
import { ContactLine } from "./components/contact-line";
import { GithubCalendar } from "./components/github-calendar";
import { Icon } from "./components/icon";
import { SpotifyCard } from "./components/spotify-card";
import { ThemeToggle } from "./components/theme-toggle";

const profiles = [
  { name: "GitHub", href: "https://github.com/caleb-kan", icon: faGithub },
  {
    name: "LinkedIn",
    href: "https://www.linkedin.com/in/caleb-kan",
    icon: faLinkedinIn,
  },
];

export function App() {
  return (
    <>
      <main className="card-main" aria-labelledby="page-title">
        <h1 id="page-title" tabIndex={-1}>
          Caleb Kan
        </h1>
        <div className="contact-row">
          <ThemeToggle />
          <ContactLine />
        </div>
        <nav className="social-links" aria-label="Social links">
          {profiles.map(({ name, href, icon }) => (
            <a
              key={name}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={name}
            >
              <Icon icon={icon} className="social-icon" />
              <span>{name}</span>
              <svg
                className="social-arrow"
                aria-hidden="true"
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3.5 12.5l9-9m-8 0h8v8" />
              </svg>
            </a>
          ))}
        </nav>
        <section className="activity" aria-labelledby="activity-title">
          <div className="activity-header">
            <h2 id="activity-title">GitHub activity</h2>
            <span>Past year</span>
          </div>
          <GithubCalendar />
        </section>
      </main>
      <SpotifyCard />
    </>
  );
}
