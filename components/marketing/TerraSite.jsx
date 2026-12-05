"use client";

import { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useInView,
  useMotionValue,
  useTransform,
} from "framer-motion";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Menu,
  X,
} from "lucide-react";
import {
  aboutUsContent,
  benefits,
  caseStudyContent,
  categories,
  eventsContent,
  menuLinks,
  months,
  posts,
  services,
  servicesSubText,
  stats,
} from "./data";
import Footer from "./Footer";

const Motion = motion;
const HIGH_RES_IMAGE_MAP = {
  "/images/hero-1.png": "/images/webp/terravyr-hero-custom-1.webp",
  "/images/hero-2.png": "/images/webp/terravyr-hero-custom-2.webp",
  "/images/hero-3.png": "/images/webp/terravyr-hero-custom-3.webp",
  "/images/hero-4.png": "/images/webp/terravyr-hero-custom-4.webp",
  "/images/user-2.png": "/images/webp/hero-trust-field-auditor.webp",
  "/images/user-3.png": "/images/webp/hero-trust-procurement-lead.webp",
  "/images/user-4.png": "/images/webp/hero-trust-sustainability-officer.webp",
};
const HERO_IMAGES = [
  HIGH_RES_IMAGE_MAP["/images/hero-1.png"],
  HIGH_RES_IMAGE_MAP["/images/hero-2.png"],
  HIGH_RES_IMAGE_MAP["/images/hero-3.png"],
  HIGH_RES_IMAGE_MAP["/images/hero-4.png"],
];
const optimizedImage = (src) => {
  if (HIGH_RES_IMAGE_MAP[src]) return HIGH_RES_IMAGE_MAP[src];
  if (src.startsWith("/images/webp/")) return src;
  const fileName = src.split("/").pop();
  const baseName = fileName.replace(/\.[^.]+$/, "");
  return `/images/webp/${baseName}.webp`;
};

const SITE_YEAR = 2026;

const SectionMeta = ({ title }) => (
  <div className="mt-20 w-full pt-10 border-t border-zinc-100 flex justify-between items-center text-sm font-medium capitalize text-zinc-400">
    <span>{title || "Section Title Here"}</span>
    <span className="text-green-900 md:text-lg lg:text-xl lg:tracking-wide space-font font-normal">
      Terravyr
    </span>
    <span>&copy;{SITE_YEAR}</span>
  </div>
);

const AnimatedCounter = ({ value = 0, isRating = false }) => {
  const count = useMotionValue(0);
  const rounded = useTransform(count, (latest) => Math.round(latest));
  const rating = useTransform(count, (latest) => latest.toFixed(1));
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });

  useEffect(() => {
    if (!inView) return undefined;
    const controls = animate(count, value, {
      duration: isRating ? 2.5 : 4,
      ease: "easeOut",
    });
    return controls.stop;
  }, [count, inView, isRating, value]);

  return (
    <Motion.span ref={ref} className="space-font">
      {isRating ? rating : rounded}
    </Motion.span>
  );
};

const PrimaryButton = ({ title, href = "/signup" }) => (
  <a
    href={href}
    className="bg-green-800 text-white px-8 py-3 lg:py-4 rounded-full text-sm tracking-wider cursor-pointer hover:bg-green-950 transition-all duration-150 ease-in hover:-translate-y-1"
  >
    {title || "Section Title"}
  </a>
);

const Navigation = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const openButtonRef = useRef(null);
  const closeButtonRef = useRef(null);
  const overlayRef = useRef(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 50);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;

    const html = document.documentElement;
    const body = document.body;
    const overlay = overlayRef.current;
    const openButton = openButtonRef.current;
    const scrollY = window.scrollY;
    const previous = {
      htmlOverflow: html.style.overflow,
      htmlOverscrollBehavior: html.style.overscrollBehavior,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyLeft: body.style.left,
      bodyRight: body.style.right,
      bodyWidth: body.style.width,
      bodyOverflow: body.style.overflow,
      bodyOverscrollBehavior: body.style.overscrollBehavior,
    };
    const focusableSelector =
      'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

    const visibleFocusable = () =>
      Array.from(overlay?.querySelectorAll(focusableSelector) ?? []).filter(
        (element) => {
          const rect = element.getBoundingClientRect();
          const styles = window.getComputedStyle(element);
          return (
            rect.width > 0 &&
            rect.height > 0 &&
            styles.visibility !== "hidden" &&
            styles.display !== "none"
          );
        },
      );

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setIsOpen(false);
        return;
      }

      if (event.key !== "Tab") return;
      const focusable = visibleFocusable();
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus({ preventScroll: true });
        return;
      }

      if (
        !event.shiftKey &&
        (document.activeElement === last ||
          !overlay?.contains(document.activeElement))
      ) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    };

    html.classList.add("terravyr-menu-locked");
    body.classList.add("terravyr-menu-locked");
    html.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";
    body.style.overscrollBehavior = "none";
    document.addEventListener("keydown", handleKeyDown);
    window.setTimeout(() => closeButtonRef.current?.focus({ preventScroll: true }), 0);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      html.classList.remove("terravyr-menu-locked");
      body.classList.remove("terravyr-menu-locked");
      html.style.overflow = previous.htmlOverflow;
      html.style.overscrollBehavior = previous.htmlOverscrollBehavior;
      body.style.position = previous.bodyPosition;
      body.style.top = previous.bodyTop;
      body.style.left = previous.bodyLeft;
      body.style.right = previous.bodyRight;
      body.style.width = previous.bodyWidth;
      body.style.overflow = previous.bodyOverflow;
      body.style.overscrollBehavior = previous.bodyOverscrollBehavior;
      window.scrollTo(0, scrollY);
      window.setTimeout(
        () => openButton?.focus({ preventScroll: true }),
        0,
      );
    };
  }, [isOpen]);

  return (
    <>
      <nav
        className={`fixed top-0 left-0 w-full z-100 transition-all duration-500 px-6 py-6 md:px-12 2xl:px-40 flex text-zinc-50 items-center justify-end lg:justify-between ${
          scrolled
            ? "bg-green-950/20 backdrop-blur-sm border-b border-white/5 py-4"
            : "bg-transparent"
        }`}
      >
        <button
          type="button"
          ref={openButtonRef}
          onClick={() => setIsOpen(true)}
          className="flex items-center gap-3 bg-white/10 backdrop-blur-md py-2 px-4 rounded-full border border-white/10 cursor-pointer hover:bg-white/20 transition-all group"
          aria-label="Open navigation menu"
          aria-haspopup="dialog"
          aria-controls="site-navigation-menu"
          aria-expanded={isOpen}
        >
          <Menu
            size={24}
            className="group-hover:rotate-90 transition-transform duration-300"
          />
          <span className="text-sm font-black uppercase tracking-widest">
            Menu
          </span>
        </button>
        <a
          href="#main-content"
          className="absolute left-[22%] lg:left-1/2 -translate-x-1/2 text-lg font-medium tracking-tighter uppercase cursor-pointer"
        >
          Terravyr <sup>&copy;</sup>
        </a>
        <a
          href="/signup"
          className="hidden md:block bg-white text-black px-6 py-2 rounded-full text-sm uppercase fontbold tracking-wide cursor-pointer hover:bg-zinc-900/80 hover:backdrop-blur-2m hover:text-zinc-50 transition-all duration-150 ease-in hover:-translate-y-1 hover:animate-border border border-transparent active:scale-95"
        >
          Explore Demo
        </a>
      </nav>

      <AnimatePresence>
        {isOpen && (
          <Motion.div
            id="site-navigation-menu"
            ref={overlayRef}
            role="dialog"
            aria-modal="true"
            aria-label="Site navigation"
            tabIndex={-1}
            initial={{ y: "-100%" }}
            animate={{ y: 0 }}
            exit={{ y: "-100%" }}
            transition={{ duration: 0.8, ease: [0.76, 0, 0.24, 1] }}
            className="terravyr-menu-overlay fixed inset-0 z-200 bg-zinc-950 text-white p-6 md:p-12 flex flex-col"
          >
            <div className="flex justify-between items-center">
              <span className="text-sm lg:text-base capitalize font-medium tracking-wider text-zinc-500">
                Navigation
              </span>
              <button
                type="button"
                ref={closeButtonRef}
                onClick={() => setIsOpen(false)}
                className="size-12 rounded-full border border-white/10 center-item cursor-pointer hover:bg-white hover:text-black transition-all"
                aria-label="Close navigation menu"
              >
                <X size={24} />
              </button>
            </div>
            <div className="flex-1 flex flex-col justify-center">
              {menuLinks.map((link, index) => (
                <Motion.div
                  key={link.title}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 * index + 0.3 }}
                  className="group flex items-center gap-6"
                >
                  <span className="text-zinc-600 text-sm font-black italic mt-4">
                    0{index + 1}
                  </span>
                  <a
                    href={link.href}
                    onClick={() => setIsOpen(false)}
                    className="text-[14vw] md:text-[5vw] font-medium tracking-tighter hover:pl-8 transition-all duration-500 group-hover:text-green-500"
                  >
                    {link.title}
                  </a>
                  <ArrowUpRight
                    size={40}
                    className="opacity-0 group-hover:opacity-100 transition-opacity text-green-500 hidden md:block"
                  />
                </Motion.div>
              ))}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 pt-8 border-t border-white/10 gap-8">
              <div>
                <p className="text-[10px] fontblack uppercase text-zinc-500 tracking-widest mb-4">
                  Location
                </p>
                <p className="text-sm">Bengaluru / San Francisco</p>
              </div>
              <div>
                <p className="text-[10px] fontblack uppercase text-zinc-500 tracking-widest mb-4">
                  Socials
                </p>
                <div className="flex gap-4 text-sm">
                  <a href="/contact" className="hover:text-green-500 transition-colors">
                    Contact
                  </a>
                  <a href="/docs" className="hover:text-green-500 transition-colors">
                    Docs
                  </a>
                </div>
              </div>
              <div className="flex flex-col items-end justify-end">
                <span className="text-zinc-700 text-[10vw] font-black leading-none select-none space-font">
                  TV&copy;
                </span>
              </div>
            </div>
          </Motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

const Hero = () => {
  const heroImages = HERO_IMAGES;
  const [active, setActive] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setActive((current) => (current + 1) % heroImages.length);
    }, 30000);
    return () => clearInterval(interval);
    // Re-arm the timer whenever the slide changes (auto or manual) so the
    // countdown and the progress line stay synchronized and restart from 0.
  }, [heroImages.length, active]);

  return (
    <section className="relative h-svh min-h-[640px] w-full overflow-hidden bg-zinc-950 text-white md:h-screen md:min-h-0">
      <div className="absolute inset-0 z-0">
        <AnimatePresence>
          <Motion.div
            key={active}
            initial={{ opacity: 0, scale: 1.1 }}
            animate={{ opacity: 0.6, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 2, ease: "easeInOut" }}
            className="absolute inset-0"
          >
            <img
              src={heroImages[active]}
              alt={`Slide ${active + 1}`}
              loading={active === 0 ? "eager" : "lazy"}
              fetchPriority={active === 0 ? "high" : "auto"}
              decoding="async"
              className="size-full object-cover saturate-150"
            />
          </Motion.div>
        </AnimatePresence>
        <div className="absolute inset-0 bg-linear-to-b from-black/60 via-transparent to-zinc-950/90 z-1" />
      </div>

      <div className="absolute top-1/2 right-6 md:right-12 -translate-y-1/2 z-20 flex flex-col gap-4">
        {heroImages.map((image, index) => (
          <button
            type="button"
            key={image}
            onClick={() => setActive(index)}
            className="flex flex-col items-end gap-1"
            aria-label={`Show hero slide ${index + 1}`}
          >
            <span
              className={`text-[8px] font-black transition-opacity duration-500 ${
                active === index ? "opacity-100" : "opacity-0"
              }`}
            >
              0{index + 1}
            </span>
            <span
              className={`h-12 w-px transition-all duration-1000 ${
                active === index ? "bg-green-500 h-20" : "bg-white/20"
              }`}
            />
          </button>
        ))}
      </div>

      <div className="relative z-10 container mx-auto h-full min-h-[640px] flex flex-col justify-center px-6 md:min-h-0 md:px-12">
        <div className="max-w-md ml-auto mb-12">
          <Motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-sm md:text-base text-zinc-300 font-medium leading-relaxed"
          >
            Terravyr is a portfolio prototype exploring evidence workflows for{" "}
            <span className="text-white font-bold underline decoration-green-500/50">
              supplier traceability
            </span>
            , Scope 3 reporting, and regenerative sourcing concepts. It is not a live compliance service and does not certify sourcing claims.{" "}
            <span className="text-white font-bold italic">
              market access.
            </span>
          </Motion.p>
        </div>

        <div className="relative">
          <Motion.h1
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="text-[15vw] md:text-[12vw] font-medium leading-[0.8] tracking-tighter"
          >
            Terravyr
          </Motion.h1>
        </div>

        <div className="absolute bottom-12 left-0 w-full px-6 md:px-12">
          <div className="w-full h-px bg-white/10 relative overflow-hidden mb-6">
            <Motion.div
              key={active}
              initial={{ x: "-100%" }}
              animate={{ x: "0%" }}
              transition={{ duration: 30, ease: "linear" }}
              className="absolute inset-0 bg-green-400/60"
            />
          </div>
          <div className="flex flex-col md:flex-row lg:items-end justify-between gap-8">
            <div className="lg:text-lg font-medium capitalize tracking-wide flex items-center gap-2">
              Roots in Sustainability
            </div>
            <div className="flex flex-wrap gap-4 md:gap-8">
              {[
                "Supplier Mapping",
                "Regenerative MRV",
                "Audit Packs",
                "Scope 3 Proof",
              ].map((link) => (
                <a
                  key={link}
                  href="#services"
                  className="text-sm capitalize tracking-wider text-zinc-400 hover:text-white"
                >
                  {link}
                </a>
              ))}
            </div>
            <Motion.a
              href="#about"
              animate={{ y: [0, 10, 0] }}
              transition={{ repeat: Infinity, duration: 2 }}
              className="size-10 rounded-full border border-white/20 center-item cursor-pointer hover:bg-white/10 transition-all"
              aria-label="Scroll to about section"
            >
              <ArrowDown size={16} />
            </Motion.a>
          </div>
        </div>
      </div>
    </section>
  );
};

const About = () => (
  <section id="about" className="bg-white py-24 md:py-32 overflow-hidden">
    <div className="container mx-auto px-6 md:px-12">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 md:gap-12 mb-32">
        {stats.map((stat, index) => (
          <Motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: index * 0.2 }}
            className="flex flex-col gap-2"
          >
            <div className="space-font text-4xl md:text-5xl font-bold tracking-tighter text-zinc-900">
              {stat.tag === "Billion" ? "$" : ""}
              <AnimatedCounter value={stat.value} />
              {stat.tag}
            </div>
            <p className="text-zinc-400 text-[10px] md:text-base capitalize">
              {stat.label}
            </p>
          </Motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start mb-32">
        <div className="lg:col-span-5">
          <div className="flex items-center gap-4 text-lg lg:text-xl capitalize tracking-wide text-zinc-400 mb-2">
            <span>//</span> Evidence Infrastructure,
          </div>
          <div className="pl-10 text-xl md:text-2xl font-medium tracking-tight text-zinc-800 italic">
            Regenerative trade,
          </div>
        </div>
        <div className="lg:col-span-7">
          <Motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-sm md:text-base text-zinc-500 font-medium leading-relaxed max-w-xl"
          >
            {aboutUsContent}
          </Motion.p>
        </div>
      </div>

      <div className="relative mt-20">
        <Motion.h2 className="text-[10vw] lg:text-[8vw] font-medium leading-none tracking-tighter text-green-900">
          <span className="text-zinc-300">Rooted in</span>Proof, <br />{" "}
          Built for Regenerative Trade
        </Motion.h2>
      </div>
      <SectionMeta title="About Us" />
    </div>
  </section>
);

const Services = () => (
  <section id="services" className="bg-white py-24 overflow-hidden">
    <div className="container mx-auto px-6 md:px-12">
      <div className="flex flex-col md:flex-row justify-between items-end mb-16 gap-8">
        <div className="max-w-xl">
          <Motion.h2
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            className="text-6xl md:text-7xl font-medium tracking-tighter text-zinc-950 mb-6"
          >
            What we verify
          </Motion.h2>
          <p className="text-sm mb:text-base text-zinc-400 font-medium leading-relaxed max-w-md">
            {servicesSubText}
          </p>
        </div>
        <PrimaryButton title="View Platform" href="/solutions" />
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4 mb-12">
        {services.map((service, index) => (
          <Motion.a
            key={service.title}
            href={service.href}
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
            className="group relative block h-[450px] overflow-hidden rounded-sm cursor-pointer"
          >
            <div className="absolute inset-0 z-0 transition-transform duration-700 group-hover:scale-110">
              <img
                src={optimizedImage(service.img)}
                alt={service.title}
                loading="lazy"
                className="size-full object-cover saturate-120 group-hover:blur-xs transition-all"
              />
              <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/20 to-transparent" />
            </div>
            <div className="absolute top-6 right-6 z-20">
              <div className="size-10 rounded-full bg-white/20 flex items-center justify-center text-white group-hover:bg-white group-hover:text-black transition-all">
                <ArrowUpRight size={18} />
              </div>
            </div>
            <div className="absolute bottom-0 left-0 w-full p-8 z-20">
              <h3 className="text-2xl font-medium text-white mb-3 tracking-tight">
                {service.title}
              </h3>
              <p className="text-xs text-zinc-300 font-medium leading-relaxed opacity-0 group-hover:opacity-100 transition-opacity duration-500 max-w-[200px]">
                {service.desc}
              </p>
            </div>
          </Motion.a>
        ))}
      </div>

      <div className="flex items-center justify-between mt-16">
        <div className="flex-1 max-w-[200px] h-[2px] bg-zinc-100 relative">
          <div className="absolute left-0 top-0 h-full w-1/4 bg-green-800" />
        </div>
        <div className="flex gap-4">
          <button
            type="button"
            onClick={() => document.getElementById("services")?.scrollIntoView({ behavior: "smooth" })}
            className="size-12 cursor-pointer rounded-full border border-zinc-200 center-item text-zinc-400 hover:border-zinc-800 hover:text-zinc-800 transition-all"
          >
            <span className="sr-only">Previous service</span>
            <ArrowLeft size={20} />
          </button>
          <button
            type="button"
            onClick={() => document.getElementById("casestudy")?.scrollIntoView({ behavior: "smooth" })}
            className="size-12 cursor-pointer rounded-full border border-zinc-200 center-item text-zinc-400 hover:border-zinc-800 hover:text-zinc-800 transition-all"
          >
            <span className="sr-only">Next service</span>
            <ArrowRight size={20} />
          </button>
        </div>
      </div>
      <SectionMeta title="Our Services" />
    </div>
  </section>
);

const CaseStudy = () => (
  <section id="casestudy" className="bg-white py-24 overflow-hidden">
    <div className="container mx-auto px-6 md:px-12">
      <div className="grid lg:grid-cols-12 gap-12 items-start mb-20">
        <div className="lg:col-span-6">
          <Motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-5xl md:text-7xl font-medium tracking-tighter text-zinc-900 leading-[0.9]"
          >
          Supplier Evidence, <br />{" "}
          <span className="text-zinc-300">Pilot Blueprints</span>
          </Motion.h2>
        </div>
        <div className="lg:col-span-6 lg:pl-12">
          <div className="flex items-center gap-3 text-lg lg:text-2xl tracking-wide lg:tracking-normal text-zinc-950 mb-6">
            <span>//</span> Illustrative pilot
          </div>
          <Motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-sm text-zinc-500 font-medium leading-relaxed"
          >
            {caseStudyContent}
          </Motion.p>
        </div>
      </div>

      <div className="grid md:grid-cols-12 gap-6 items-end mb-16">
        <Motion.a
          href="/case-studies"
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          className="md:col-span-7 block h-[500px] 2xl:h-[600px] bg-zinc-100 overflow-hidden rounded-sm relative"
        >
          <img
            src={optimizedImage("/images/case-main.png")}
          alt="Illustrative sourcing landscape"
            loading="lazy"
            className="size-full object-cover saturate-120 hover:sclae-105 transition-transform duration-1000 cursor-pointer"
          />
          <div className="absolute inset-0 bg-linear-to-t from-zinc-950/80 to-transparent pointer-events-none" />
        </Motion.a>
        <div className="md:col-span-5 flex flex-col gap-6">
          <div className="grid grid-cols-2 gap-6">
            {[
              { src: "/images/case-2.png", alt: "Detail 1" },
              { src: "/images/case-3.png", alt: "Detail 2" },
            ].map((image) => (
              <Motion.a
                key={image.src}
                href="/case-studies"
                initial={{ opacity: 0, x: 20 }}
                whileInView={{ opacity: 1, x: 0 }}
                className="block aspect-square bg-zinc-100 rounded-sm overflow-hidden hover:-translate-y-2 transition-all duration-200 ease-in"
              >
                <img
                  src={optimizedImage(image.src)}
                  alt={image.alt}
                  loading="lazy"
                  className="size-full object-cover cursor-pointer hover:scale-105 transition-all duration-200 ease-in"
                />
              </Motion.a>
            ))}
          </div>
          <div className="flex items-center justify-end gap-6 mt-12">
            <span className="text-[10px] font-black uppercase tracking-widest text-zinc-300">
              Prev
            </span>
            <div className="flex-1 max-w-[120px] h-[2px] bg-zinc-100 relative">
              <div className="absolute left-0 top-0 h-full w-1/2 bg-green-800" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest text-zinc-300">
              Next
            </span>
          </div>
          <div className="mt-auto text-right">
            <h3 className="text-5xl md:text-7xl font-medium tracking-tighter text-zinc-200">
              Portfolio
            </h3>
            <div className="text-4xl md:text-6xl font-medium tracking-tighter text-green-900 mt-[-4px] space-font">
              202<AnimatedCounter value={5} />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-12 pt-12 border-t border-zinc-100">
        {[
          { label: "Year", value: "2025" },
          { label: "Category", value: "EUDR Evidence" },
          { label: "Scenario", value: "Illustrative pilot" },
        ].map((item) => (
          <div key={item.label} className="flex flex-col gap-2">
            <span className="text-sm capitalize tracking-wide text-zinc-300">
              {item.label}
            </span>
            <span className="text-sm font-bold text-zinc-900 tracking-tight">
              {item.value}
            </span>
          </div>
        ))}
      </div>
      <SectionMeta title="Case Study" />
    </div>
  </section>
);

const Events = () => {
  const [activeMonth, setActiveMonth] = useState(0);
  const eventTitles = [
    "The EUDR Evidence and Regenerative Supply Chain Symposium",
    "Supplier Mapping and Geolocation Evidence Workshop",
    "Scope 3 Sourcing Intelligence Field Lab",
    "Regenerative MRV Evidence Review",
    "Audit Pack Readiness Roundtable",
    "Supplier Risk and Market Access Briefing",
  ];
  const activeEventTitle = eventTitles[activeMonth] ?? eventTitles[0];

  return (
  <section id="events" className="bg-white py-24 overflow-hidden">
    <div className="container mx-auto px-6 md:px-12">
      <div className="flex flex-col items-start gap-4 mb-12 sm:flex-row sm:items-center sm:gap-6">
        <span className="text-lg lg:text-2xl text-nowrap capitalize text-zinc-400">
          Event
        </span>
        <h2 className="text-3xl sm:text-4xl md:text-5xl font-medium tracking-tighter text-zinc-950 lg:ml-[21%] 2xl:ml-[25%]">
          Deforestation-Free Sourcing 101
        </h2>
      </div>

      <div className="relative w-full min-h-[500px] rounded-sm overflow-hidden group">
        <div className="absolute inset-0 z-0">
          <img
            src={optimizedImage("/images/event-bg.jpg")}
            alt="Supplier evidence landscape"
            loading="lazy"
            className="size-full object-cover transition-transform duration-1000 saturate-120 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-linear-to-tl from-black/70 to-black/30" />
        </div>
        <div className="relative z-10 size-full grid md:grid-cols-12 p-8 md:p-16">
          <div className="md:col-span-8 flex flex-col justify-center">
            <Motion.h3
              key={activeEventTitle}
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              className="text-4xl md:text-6xl font-medium tracking-tighter text-white leading-[0.9] max-w-2xl"
            >
              {activeEventTitle}
            </Motion.h3>
            <Motion.a
              href="/signup"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="mt-12 bg-white text-zinc-950 px-8 py-3 hover:bg-green-700 hover:rounded-full hover:text-zinc-50 transition-all duration-200 ease-in border border-transparent hover:animate-border rounded-sm text-lg capitalize cursor-pointer tracking-wider w-fit"
            >
              Join Now
            </Motion.a>
          </div>
          <div className="md:col-span-4 flex flex-col justify-center items-end border-l border-white/20 pl-8">
            <div className="space-y-6 text-right">
              {months.map((month, index) => (
                <button
                  type="button"
                  key={month}
                  onClick={() => setActiveMonth(index)}
                  className={`block cursor-pointer transition-all duration-300 ${
                    activeMonth === index
                      ? "text-white text-xl md:text-2xl font-bold border-b-2 border-white pb-1"
                      : "text-white/40 text-sm md:text-base font-medium hover:text-white"
                  } `}
                >
                  {month}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-12 gap-12 mt-20 items-start">
        <div className="md:col-span-5">
          <div className="flex items-center gap-4 text-lg lg:text-xl capitalize tracking-wide text-zinc-400 mb-2">
            Traceability by Design.
          </div>
          <div className="text-xl md:text-2xl font-medium tracking-tight text-zinc-800 pl-8 italic border-l-2 border-zinc-100">
            Evidence by Default.
          </div>
        </div>
        <div className="md:col-span-7">
          <p className="text-xs md:text-sm text-zinc-500 font-medium leading-relaxed max-w-lg ml-auto text-right">
            {eventsContent}
          </p>
        </div>
      </div>
      <SectionMeta title="Events" />
    </div>
  </section>
  );
};

const Journal = () => {
  const [activeCategory, setActiveCategory] = useState("All");
  const visiblePosts =
    activeCategory === "All" ? posts : posts.filter((post) => post.category === activeCategory);

  return (
  <section id="blogs" className="bg-white py-24 overflow-hidden">
    <div className="container mx-auto px-6 md:px-12">
      <div className="flex justify-end mb-24">
        <Motion.h2
          initial={{ opacity: 0, x: 20 }}
          whileInView={{ opacity: 1, x: 0 }}
          className="text-2xl md:text-4xl font-medium tracking-tight text-right max-w-xl text-zinc-900"
        >
          Our journal is a{" "}
          <span className="text-zinc-400">field guide</span> for teams proving
          origin, impact, and compliance across the future of{" "}
          <span className="text-zinc-300">food trade.</span>
        </Motion.h2>
      </div>

      <div className="grid lg:grid-cols-12 gap-12">
        <div className="lg:col-span-3 space-y-6">
          {categories.map((category) => (
            <button
              type="button"
              key={category}
              onClick={() => setActiveCategory(category)}
              className={`block text-sm md:text-lg lg:text-xl capitalize cursor-pointer transition-all ${
                activeCategory === category
                  ? "text-zinc-950 font-semibold"
                  : "text-zinc-300 hover:text-green-900"
              }`}
            >
              // {category}
            </button>
          ))}
        </div>
        <div className="lg:col-span-9 grid md:grid-cols-2 gap-x-12 gap-y-24">
          {visiblePosts.map((post) => (
            <Motion.a
              key={post.title}
              href={post.href}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: post.delay, duration: 0.6 }}
              className="group block cursor-pointer"
            >
              <div className="aspect-4/5 bg-zinc-100 mb-8 overflow-hidden rounded-sm">
                <img
                  src={optimizedImage(post.image)}
                  alt={post.title}
                  loading="lazy"
                  className="size-full object-cover grayscale-30 group-hover:grayscale-0 group-hover:scale-105 transition-all duration-700"
                />
              </div>
              <h3 className="text-xl md:text-2xl font-medium tracking-tight text-zinc-950 mb-4 group-hover:text-green-800 transition-colors">
                {post.title}
              </h3>
              <p className="text-xs md:text-sm text-zinc-400 font-medium leading-relaxed mb-6">
                {post.excerpt}
              </p>
              <div className="text-sm lg:text-base tracking-wide text-green-900 font-semibold border-b-2 border-green-900 pb-1 w-fit">
                Learn More
              </div>
            </Motion.a>
          ))}
        </div>
      </div>

      <div className="mt-32">
        <div className="flex items-center gap-4 text-lg lg:text-xl capitalize tracking-wide text-zinc-400 mb-2">
          Verifying the Source
        </div>
        <div className="text-xl md:text-2xl font-medium tracking-tight text-zinc-800 pl-12 italic border-l-2 border-zinc-100">
          Protecting Market Access.
        </div>
      </div>
      <SectionMeta title="Blogs" />
    </div>
  </section>
  );
};

const Benefits = () => (
  <section id="why-us" className="bg-white py-24 md:py-32 overflow-hidden">
    <div className="container mx-auto px-6 md:px-12">
      <div className="flex flex-col items-center text-center mb-24">
        <Motion.h2
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-4xl md:text-6xl font-medium tracking-tighter text-zinc-950 max-2-4xl leading-[1.1] mb-8"
        >
          Why Choose <span className="text-zinc-400">Terravyr</span> for the
          New Rules of Food Trade? <br /> Compliance, Traceability, and{" "}
          <span className="text-zinc-300">Regenerative Proof</span>
        </Motion.h2>
        <div className="flex flex-col md:flex-row items-center gap-8 w-full justify-between mt-12 border-b border-zinc-100 pb-12">
          <p className="text-xs md:text-sm text-zinc-400 font-medium tracking-tight">
            Build trusted evidence once, then reuse it across buyers, auditors, and reports.
          </p>
          <PrimaryButton title="Explore the Demo" href="/signup" />
        </div>
      </div>

      <div className="grid gap-6 items-start lg:grid-cols-3">
        {benefits.map((benefit) => (
          <Motion.a
            key={benefit.id}
            href={benefit.href}
            className={`relative p-8 md:p-10 rounded-sm flex flex-col min-h-[400px] transition-all duration-500 group cursor-pointer ${
              benefit.variant === "primary"
                ? "bg-green-800 text-white mt-0"
                : "bg-zinc-50 text-zinc-950 mt-12 lg:mt-24"
            }`}
          >
            <div className="flex justify-between items-start mb-16">
              <div className="flex items-start gap-2">
                <span className="text-lg capitalize opacity-40">
                  {benefit.id}
                </span>
                <h3 className="text-2xl md:text-3xl font-medium tracking-tight leading-none">
                  {benefit.title}
                </h3>
              </div>
              <div
                className={`size-10 rounded-full border center-item transition-all ${
                  benefit.variant === "primary"
                    ? "border-white/20 group-hover:bg-white group-hover:text-green-800"
                    : "border-zinc-200 group-hover:bg-green-800 group-hover:text-white"
                }`}
              >
                <ArrowUpRight size={18} />
              </div>
            </div>
            <div className="mt-auto">
              <span
                className={`text-sm tracking-wide mb-4 block ${
                  benefit.variant === "primary"
                    ? "text-green-300"
                    : "text-zinc-400"
                }`}
              >
                {benefit.tag}
              </span>
              <p
                className={`text-sm lg:text-base leading-relaxed font-medium ${
                  benefit.variant === "primary"
                    ? "text-green-50/80"
                    : "text-zinc-500"
                }`}
              >
                {benefit.desc}
              </p>
            </div>
          </Motion.a>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-12 mt-32">
        <div className="md:col-span-5">
          <div className="flex items-center gap-4 text-lg lg:text-xl capitalize tracking-wide text-zinc-400 mb-2">
            Organize once,
          </div>
          <div className="text-xl md:text-2xl font-medium tracking-tight text-zinc-800 pl-8 italic border-l-2 border-zinc-100">
            Reuse across the workflow.
          </div>
        </div>
      </div>
      <SectionMeta title="Why Us" />
    </div>
  </section>
);

const Cta = () => {
  return (
  <>
    <section
      id="cta"
      className="relative min-h-[640px] w-full overflow-hidden bg-zinc-950 flex flex-col justify-center items-center py-20 md:h-[60vh] md:min-h-0 md:py-0"
    >
      <div className="absolute inset-0 z-0 flex">
        <div className="size-full">
          <img
            src={optimizedImage("/images/cta-right.jpg")}
            alt="Image"
            loading="lazy"
            className="size-full object-cover"
          />
        </div>
        <div className="absolute inset-0 bg-linear-to-b from-green-950/90 to-transparent" />
      </div>
      <div className="container relative z-10 mx-auto px-6 md:px-12 text-center">
        <div className="flex justify-center gap-8 md:gap-16 mb-10 overflow-hidden">
          {[1, 2, 3, 4, 5, 6].map((item) => (
            <span
              key={item}
              className="text-sm capitalize text-white/40 whitespace-nowrap"
            >
              Product Prototype
            </span>
          ))}
        </div>
        <Motion.h2
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8 }}
          className="text-4xl md:text-7xl font-medium tracking-tighter text-white leading-[0.9] mb-12"
        >
          Explore the Supplier Evidence <br /> Workflow Prototype
        </Motion.h2>
        <div className="flex flex-col items-center">
          <a href="/signup" className="inline-flex rounded-full bg-white px-8 py-4 text-xs font-black uppercase tracking-widest text-green-950 transition-colors hover:bg-green-100">
            Explore the demo
          </a>
          <p className="mt-4 max-w-lg text-sm text-white/70">Demo records are illustrative. Do not submit real supplier, customer, or personal data.</p>
        </div>
      </div>
    </section>
    <div className="container mx-auto px-6 md:px-12">
      <SectionMeta title="CTA" />
    </div>
  </>
  );
};

const TerraSite = () => (
  <div className="min-h-screen bg-white text-zinc-800">
    <Navigation />
    <main id="main-content" className="max-w-8xl mx-auto">
      <Hero />
      <About />
      <Services />
      <CaseStudy />
      <Events />
      <Journal />
      <Benefits />
      <Cta />
    </main>
    <Footer />
  </div>
);

export default TerraSite;
