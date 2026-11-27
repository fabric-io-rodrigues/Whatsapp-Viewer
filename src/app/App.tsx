import { useLiveQuery } from 'dexie-react-hooks';
import { HashRouter, Navigate, Route, Routes } from 'react-router';
import { Layout } from './Layout';
import { db } from '@/core/db';
import { ChatsPage } from '@/pages/ChatsPage';
import { ImportPage } from '@/pages/ImportPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { PrivacyPage } from '@/pages/PrivacyPage';

// Hash router: o GitHub Pages não tem fallback de SPA, então as rotas ficam após o "#".
export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="importar" element={<ImportPage />} />
          <Route path="conversas" element={<ChatsPage />} />
          <Route path="privacidade" element={<PrivacyPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}

/** Com conversas salvas, abre direto no visualizador; senão, na importação. */
function Home() {
  const count = useLiveQuery(() => db.chats.count(), []);
  if (count === undefined) return null;
  return <Navigate to={count > 0 ? '/conversas' : '/importar'} replace />;
}
