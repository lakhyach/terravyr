import { ArrowUpRight } from "lucide-react";

const SITE_YEAR = 2026;

const Footer = () => {
  const links = [
    { title: "About", href: "/about" },
    { title: "Services", href: "/services" },
    { title: "Case Studies", href: "/case-studies" },
    { title: "Blog", href: "/blog" },
    { title: "Pricing", href: "/pricing" },
    { title: "Trust", href: "/trust" },
    { title: "Status", href: "/status" },
  ];

  const socials = [
    { title: "Contact", href: "/contact" },
    { title: "Docs", href: "/docs" },
    { title: "Roadmap", href: "/roadmap" },
    { title: "Privacy Policy", href: "/privacy" },
    { title: "Terms of Service", href: "/terms" },
    { title: "Cookie Policy", href: "/cookies" },
    { title: "Billing & Refunds", href: "/billing-policy" },
    { title: "DPA", href: "/dpa" },
    { title: "Security", href: "/security" },
  ];

  return (
    <footer
      id="footer"
      className="bg-white pt-24 pb-12 mt-10  min-h-[60vh] flex flex-col justify-between"
    >
      <div className="container mx-auto px-6 md:px-12 w-full">
        {/* MAIN FOOTER GRID */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12 items-start mb-24">
          {/* Company Info */}
          <div className="md:col-span-3">
            <p className="text-lg font-bold text-zinc-950 mb-2">
              Terravyr <sup>©</sup>
            </p>
            <p className="text-xs text-zinc-400 font-medium tracking-tight">
              Dibrugarh, Assam, India
            </p>
          </div>

          {/* Navigation Links */}
          <div className="md:col-span-2 flex flex-col gap-3">
            {links.map((link, i) => (
              <a
                key={i}
                href={link.href}
                className="text-xs font-medium text-zinc-400 hover:text-zinc-950 transition-colors w-fit"
              >
                {link.title}
              </a>
            ))}
          </div>

          {/* Social Links */}
          <div className="md:col-span-2 flex flex-col gap-3">
            {socials.map((social, i) => (
              <a
                key={i}
                href={social.href}
                className="text-xs font-medium text-zinc-400 hover:text-zinc-950 transition-colors w-fit"
              >
                {social.title}
              </a>
            ))}
          </div>

          {/* Contact Email */}
          <div className="md:col-span-2 flex flex-col gap-3">
            <a
              href="mailto:lakhya.support@gmail.com"
              className="text-xs font-medium text-zinc-400 hover:text-zinc-950 transition-colors"
            >
              lakhya.support@gmail.com
            </a>
            <a
              href="/cookies"
              data-cookie-preferences
              className="text-xs font-medium text-zinc-400 hover:text-zinc-950 transition-colors w-fit"
            >
              Cookie preferences
            </a>
          </div>

          {/* Call to Action Callout */}
          <div className="md:col-span-3 flex flex-col items-end">
            <div className="text-right mb-6">
              <h3 className="text-3xl font-medium tracking-tighter text-zinc-300 leading-none">
                Reach Out
              </h3>
              <h3 className="text-3xl font-medium tracking-tighter text-zinc-950 leading-none mt-1">
                with Terravyr
              </h3>
            </div>

            <a
              href="/signup"
              className="h-12 w-12 rounded-full border border-zinc-200 flex items-center justify-center text-zinc-950 cursor-pointer"
              aria-label="Start Terravyr signup"
            >
              <ArrowUpRight size={20} />
            </a>
          </div>
        </div>
      </div>

      {/* MASSIVE BRAND MARK */}
      <div className="container mx-auto px-6 md:px-12 w-full overflow-visible lg:overflow-hidden">
        <h1
          className="text-[20vw] lg:text-[16vw] 2xl:text-[13.5vw] lg:text-nowrap font-medium leading-none tracking-tighter lg:my-10 text-green-900/90 select-none relative"
        >
          Terravyr{" "}
          <sup className="space-font relative -left-5 lg:-left-20 ">&copy;</sup>
        </h1>
      </div>

      {/* FINAL COPYRIGHT BAR */}
      <div className="container mx-auto px-6 md:px-12 w-full mt-8">
        <div className="flex flex-col justify-between gap-4 text-center text-sm tracking-wide text-zinc-300 pt-8 border-t border-zinc-50 sm:flex-row sm:text-left">
          <a href="/privacy" className="hover:text-green-700 transition-all duration-200 ease-in">
            ©{SITE_YEAR} Terravyr
          </a>
          <a href="/about" className="hover:text-green-700 ease-in transition-all duration-200">
            Evidence infrastructure for regenerative trade
          </a>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
