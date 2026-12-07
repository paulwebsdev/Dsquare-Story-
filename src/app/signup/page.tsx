import {AuthForm} from "@/components/auth-form";

export const metadata = {
  title: "Create a free account and join DSquare Stories",
  description: "Sign up for a free DSquare Stories account to discover stories, follow writers, join the reading community and publish your own stories.",
  alternates: { canonical: "/signup" },
  robots: { index: true, follow: true },
};

export default function Page() {
  return <div className="auth-page"><AuthForm mode="signup"/></div>;
}
