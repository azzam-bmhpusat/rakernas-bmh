"use client";

import {
  Children,
  cloneElement,
  isValidElement,
  useEffect,
  type ComponentPropsWithoutRef,
  type ElementType,
  type ReactElement,
  type ReactNode,
} from "react";
import { ReactLenis, useLenis } from "lenis/react";
import { motion, useReducedMotion, type Variants } from "motion/react";
import "lenis/dist/lenis.css";

/**
 * Bahasa gerak tunggal untuk seluruh dashboard admin: satu easing, satu durasi,
 * satu jeda stagger. Beranda dan situs publik memakai `reveal.tsx` / `smooth-scroll.tsx`
 * sendiri dan tidak terpengaruh.
 */
export const ADMIN_EASE = [0.22, 1, 0.36, 1] as const;
export const ADMIN_DURATION = 0.4;
export const ADMIN_STAGGER = 0.05;
export const ADMIN_OFFSET_Y = 12;

/** Base UI mengunci scroll lewat gaya inline `overflow-y: hidden` pada html/body. */
function isPageScrollLocked() {
  const { documentElement: html, body } = document;
  return (
    html.style.overflowY === "hidden" ||
    body.style.overflowY === "hidden" ||
    body.style.position === "fixed"
  );
}

/** Menghentikan Lenis selama dialog/sheet terbuka agar halaman di belakangnya tidak ikut bergulir. */
function ScrollLockSync() {
  const lenis = useLenis();

  useEffect(() => {
    if (!lenis) return;
    const sync = () => (isPageScrollLocked() ? lenis.stop() : lenis.start());
    const observer = new MutationObserver(sync);
    const options = { attributes: true, attributeFilter: ["style"] };
    observer.observe(document.documentElement, options);
    observer.observe(document.body, options);
    sync();
    return () => {
      observer.disconnect();
      lenis.start();
    };
  }, [lenis]);

  return null;
}

/** Smooth scroll (Lenis) untuk layout admin. Scroll bersarang (tabel, daftar, popup) tetap native. */
export function AdminSmoothScroll({ children }: { children: ReactNode }) {
  const reduceMotion = useReducedMotion();

  return (
    <ReactLenis
      root
      options={{
        lerp: 0.1,
        smoothWheel: !reduceMotion,
        anchors: false,
        allowNestedScroll: true,
      }}
    >
      <ScrollLockSync />
      {children}
    </ReactLenis>
  );
}

function pageVariants(): Variants {
  return {
    hidden: {},
    shown: { transition: { staggerChildren: ADMIN_STAGGER } },
  };
}

function itemVariants(reduceMotion: boolean | null): Variants {
  return {
    hidden: reduceMotion ? { opacity: 0 } : { opacity: 0, y: ADMIN_OFFSET_Y },
    shown: {
      opacity: 1,
      y: 0,
      transition: { duration: reduceMotion ? 0.15 : ADMIN_DURATION, ease: ADMIN_EASE },
    },
  };
}

type PageTag = "div" | "section" | "form";

type AdminPageProps<T extends PageTag> = {
  as?: T;
  children: ReactNode;
} & Omit<ComponentPropsWithoutRef<T>, "as" | "children">;

/**
 * Akar halaman admin: anak-anak langsung masuk berurutan (fade + geser kecil) saat
 * konten menggantikan skeleton. Elemen DOM dijadikan elemen `motion.*` agar kelas
 * tampilan (`hidden`, `lg:block`, grid) dan `space-y-*` tidak berubah; komponen
 * dibungkus satu `motion.div`.
 */
export function AdminPage<T extends PageTag = "div">({
  as,
  children,
  ...rest
}: AdminPageProps<T>) {
  const reduceMotion = useReducedMotion();
  const item = itemVariants(reduceMotion);
  const Root = motion[(as ?? "div") as PageTag] as ElementType;

  const animated = Children.toArray(children).map((child) => {
    if (typeof child === "string" || typeof child === "number") return child;
    if (!isValidElement(child)) return child;
    const el = child as ReactElement<Record<string, unknown>>;
    if (typeof el.type === "string" && el.type in motion) {
      const Tag = motion[el.type as PageTag] as ElementType;
      const { children: inner, ...props } = el.props;
      return (
        <Tag key={el.key} {...props} variants={item}>
          {inner as ReactNode}
        </Tag>
      );
    }
    return (
      <motion.div key={el.key} variants={item}>
        {cloneElement(el)}
      </motion.div>
    );
  });

  return (
    <Root variants={pageVariants()} initial="hidden" animate="shown" {...rest}>
      {animated}
    </Root>
  );
}

/** Fade singkat saat berpindah rute (dipakai `app/(admin)/template.tsx`). */
export function AdminRouteFade({ children }: { children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2, ease: ADMIN_EASE }}
    >
      {children}
    </motion.div>
  );
}
