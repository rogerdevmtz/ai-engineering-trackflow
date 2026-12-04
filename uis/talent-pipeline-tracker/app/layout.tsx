import type { Metadata } from "next";
import localFont from "next/font/local";
import Link from "next/link";
import Image from "next/image";
import logo from "../../website/public/brand/trackflow-logo.svg";
import "./globals.css";

const archivo = localFont({ src: "../../website/public/fonts/archivo-latin-variable.woff2",
  variable: "--archivo", weight: "100 900", display: "swap" });

export const metadata: Metadata = {
  title: "Candidaturas | TrackFlow",
  description: "Seguimiento de candidaturas de People & Talent de TrackFlow.",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es" className={archivo.variable}><body>
    <a className="skip" href="#contenido">Saltar al contenido</a>
    <header className="top"><div className="shell top-inner">
      <Link href="/" aria-label="TrackFlow · Candidaturas">
        <Image src={logo} alt="TrackFlow" width={760} height={154} priority unoptimized />
      </Link>
      <span className="team">People &amp; Talent</span>
      <span className="demo"><i aria-hidden="true" /> Datos de demostración</span>
    </div></header>
    <main id="contenido" className="shell workspace">{children}</main>
  </body></html>;
}
