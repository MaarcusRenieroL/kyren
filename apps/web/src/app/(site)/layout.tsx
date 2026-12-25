import type { JSX, ReactNode } from "react";

import { serif } from "../fonts";

export default function SiteLayout({
  children,
}: Readonly<{ children: ReactNode }>): JSX.Element {
  return <div className={serif.variable}>{children}</div>;
}
