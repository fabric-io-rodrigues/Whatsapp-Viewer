import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center">
      <h1 className="text-2xl font-bold">Página não encontrada</h1>
      <Link to="/" className="mt-4 inline-block text-brand-700 hover:underline dark:text-brand-400">
        Voltar ao início
      </Link>
    </div>
  );
}
