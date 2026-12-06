import Link from "next/link";

export default function NotFound() {
  return (
    <>
      <h1>Guide not found</h1>
      <p className="lede">There’s no guide at this link.</p>
      <p style={{ marginTop: 20 }}>
        <Link className="btn p" href="/generate">Generate one</Link>{" "}
        <Link className="btn" href="/">Back to the library</Link>
      </p>
    </>
  );
}
