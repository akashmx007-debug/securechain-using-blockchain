import { Link } from "react-router";

export default function NotFound() {
  return <section className="state"><title>Page not found · Securechain</title><h1>This page does not exist</h1><p>The link may be old. Start from the <Link className="link" to="/">overview</Link>, or <Link className="link" to="/trace">trace a product</Link>.</p></section>;
}
