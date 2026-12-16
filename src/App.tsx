import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { Shell } from '@/components/layout/Shell';
import Home from '@/pages/Home';

const Learn = lazy(() => import('@/pages/Learn'));
const LearnTopic = lazy(() => import('@/pages/LearnTopic'));
const Cases = lazy(() => import('@/pages/Cases'));
const CasePage = lazy(() => import('@/pages/CasePage'));
const Practice = lazy(() => import('@/pages/Practice'));
const Flashcards = lazy(() => import('@/pages/Flashcards'));
const Frameworks = lazy(() => import('@/pages/Frameworks'));
const Sources = lazy(() => import('@/pages/Sources'));
const NotFound = lazy(() => import('@/pages/NotFound'));

const OLD: [string, string][] = [
  ['/reference', '/frameworks'], ['/settings', '/sources'], ['/quiz', '/practice'], ['/formulas', '/frameworks'],
];

// module ids from the first version of the app
const MODULES: Record<string, string> = {
  principles: 'principles', consent_capacity: 'consent', confidentiality: 'confidentiality', end_of_life: 'endoflife',
  professionalism: 'professionalism', research: 'research', public_health: 'justice', safety_qi: 'safety-science', communication: 'communication',
};

function OldModule() {
  const { moduleId = '' } = useParams();
  const to = MODULES[moduleId];
  return <Navigate to={to ? `/learn/${to}` : '/learn'} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Shell>
        <Suspense fallback={<div className="py-20 text-center text-muted-foreground">Loading…</div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/learn" element={<Learn />} />
            <Route path="/learn/:id" element={<LearnTopic />} />
            <Route path="/cases" element={<Cases />} />
            <Route path="/cases/:id" element={<CasePage />} />
            <Route path="/practice" element={<Practice />} />
            <Route path="/flashcards" element={<Flashcards />} />
            <Route path="/frameworks" element={<Frameworks />} />
            <Route path="/modules/:moduleId/*" element={<OldModule />} />
            <Route path="/sources" element={<Sources />} />
            {/* links from the first version of the app */}
            {OLD.flatMap(([from, to]) => [
              <Route key={from} path={from} element={<Navigate to={to} replace />} />,
              <Route key={from + '/*'} path={from + '/*'} element={<Navigate to={to} replace />} />,
            ])}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </Shell>
    </BrowserRouter>
  );
}
