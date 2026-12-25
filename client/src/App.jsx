import { lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { Layout } from "./components/Layout";
import Overview from "./pages/Overview";

const Tasks = lazy(() => import("./pages/Tasks"));
const Products = lazy(() => import("./pages/Products"));
const Trace = lazy(() => import("./pages/Trace"));
const Transactions = lazy(() => import("./pages/Transactions"));
const Roles = lazy(() => import("./pages/Roles"));
const NotFound = lazy(() => import("./pages/NotFound"));

// The previous version's addresses still work, so old links and bookmarks land in the right place.
const MOVED = {
  "/explorer": "/trace", "/roleAdmin": "/roles",
  "/manufacturer/manufacture": "/?register=1", "/manufacturer/ship": "/tasks", "/manufacturer/allManufacture": "/products?mine",
  "/ThirdParty/allProducts": "/tasks", "/ThirdParty/receive": "/tasks", "/ThirdParty/ship": "/tasks",
  "/DeliveryHub/receive": "/tasks", "/DeliveryHub/ship": "/tasks",
  "/Customer/buy": "/tasks", "/Customer/receive": "/tasks", "/Customer/allReceived": "/products?mine",
};

export const AppRoutes = () => (
  <Routes>
    <Route element={<Layout />}>
      <Route index element={<Overview />} />
      <Route path="tasks" element={<Tasks />} />
      <Route path="products" element={<Products />} />
      <Route path="trace/:uid?" element={<Trace />} />
      <Route path="transactions" element={<Transactions />} />
      <Route path="roles" element={<Roles />} />
      {Object.entries(MOVED).map(([from, to]) => <Route key={from} path={from} element={<Navigate to={to} replace />} />)}
      <Route path="*" element={<NotFound />} />
    </Route>
  </Routes>
);

export default function App() {
  return <BrowserRouter basename={import.meta.env.BASE_URL}><AppRoutes /></BrowserRouter>;
}
