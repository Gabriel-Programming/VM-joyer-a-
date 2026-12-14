import type { Metadata } from "next";
import Header from "@/components/Header";
import Medidor from "@/components/Medidor";
import Footer from "@/components/Footer";

export const metadata: Metadata = {
  title: "Mide tu talla de anillo · VM Joyería SpA",
  description:
    "Mide tu dedo con una tira de papel, o un anillo que te quede bien, con una regla y descubre tu talla al instante.",
};

export default function PaginaMedidor() {
  return (
    <>
      <Header />
      <main className="flex-1">
        <Medidor />
      </main>
      <Footer />
    </>
  );
}
