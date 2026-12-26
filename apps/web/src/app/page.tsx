import { JSX } from "react";

import { LandingPage } from "../components/landing-page/landing-page";
import { serif } from "./fonts";

// Keeping the page free of headers()/cookies() lets it be prerendered and
// cached at the edge while still accessible to both guests and signed-in users.
export default function Home(): JSX.Element {
  return (
    <div className={serif.variable}>
      <LandingPage />
    </div>
  );
}
