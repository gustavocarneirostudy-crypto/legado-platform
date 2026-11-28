import type { Metadata } from "next";
import "./globals.css";
export const metadata:Metadata={title:"LEGADO — Digital Succession Registry",description:"Cartório digital demonstrativo para registros sucessórios e múltiplas jurisdições fictícias."};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="pt-BR"><body>{children}</body></html>;}
