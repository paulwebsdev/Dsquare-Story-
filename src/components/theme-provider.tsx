'use client';
import {createContext,useContext,useEffect,useMemo,useState} from "react";

type Theme = "light" | "dark";
const C = createContext<{theme:Theme;toggleTheme:()=>void}>({
  theme:"light",
  toggleTheme:()=>{}
});

export function ThemeProvider({children}:{children:React.ReactNode}) {
  const [theme,setTheme] = useState<Theme>("light");

  useEffect(() => {
    const savedTheme:Theme = localStorage.getItem("dsquareweb-theme") === "dark" ? "dark" : "light";
    document.documentElement.classList.toggle("dark", savedTheme === "dark");
    const timer = window.setTimeout(() => setTheme(savedTheme), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const value = useMemo(() => ({
    theme,
    toggleTheme() {
      const nextTheme:Theme = theme === "light" ? "dark" : "light";
      setTheme(nextTheme);
      document.documentElement.classList.toggle("dark", nextTheme === "dark");
      localStorage.setItem("dsquareweb-theme", nextTheme);
    }
  }), [theme]);

  return <C.Provider value={value}>{children}</C.Provider>;
}

export const useTheme = () => useContext(C);
