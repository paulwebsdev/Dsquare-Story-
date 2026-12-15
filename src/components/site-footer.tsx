import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div>
          <Link href="/" className="footer-brand">DSquare Stories</Link>
          <p>Read · Imagine · Belong.</p>
        </div>
        <div className="footer-links">
          <Link href="/discover">Discover</Link>
          <Link href="/people">People</Link>
          <Link href="/help">Help Centre</Link>
          <Link href="/clubs">Story Clubs</Link>
          <Link href="/offline">Offline Library</Link>
          <Link href="/advertise">Advertise with us</Link>
          <Link href="/signup">Become a writer</Link>
          <Link href="/login">Sign in</Link>
          <Link href="/about">About</Link>
          <Link href="/contact">Contact</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
        </div>
        <div className="footer-ownership">
          <small>Created and owned by DSquare.</small>
          <small>© {new Date().getFullYear()} DSquare. All rights reserved.</small>
        </div>
      </div>
    </footer>
  );
}
