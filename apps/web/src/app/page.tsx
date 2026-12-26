import { JSX } from "react";

import { LandingPage } from "../components/landing-page/landing-page";
import { serif } from "./fonts";

export default function Home(): JSX.Element {
  return (
    <div className={serif.variable}>
      <LandingPage />
    </div>
  );
}
