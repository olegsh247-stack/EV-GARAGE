import { AdminNav } from "../AdminNav";
import { ImportCalculatorForm } from "./ImportCalculatorForm";

export const dynamic = "force-dynamic";

export default function AdminCalculatorPage() {
  return (
    <main className="min-h-screen bg-surface px-5 py-10">
      <div className="mx-auto max-w-[1200px]">
        <AdminNav title="Калькулятор личного ввоза" />
        <p className="mt-5 max-w-3xl text-sm leading-6 text-ink-soft">
          Внутренний инструмент EV-GARAGE. Страница доступна только после входа в админ-панель и не добавлена в публичную навигацию сайта.
        </p>
        <ImportCalculatorForm />
      </div>
    </main>
  );
}
