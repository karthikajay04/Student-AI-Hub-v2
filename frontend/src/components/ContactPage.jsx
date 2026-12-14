import React, { useState } from "react";
import axios from "axios";
import { ArrowRight, CheckCircle2, AlertCircle } from "lucide-react";
import { API_BASE_URL } from "../api";

const ContactPage = () => {
  const [form, setForm] = useState({
    name: "",
    email: "",
    message: "",
  });

  const [status, setStatus] = useState("");

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus("loading");

    try {
      const res = await axios.post(`${API_BASE_URL}/api/contact`, form);

      if (res.data.success) {
        setStatus("success");
        setForm({ name: "", email: "", message: "" });
      } else {
        setStatus("error");
      }
    } catch (err) {
      console.error(err);
      setStatus("error");
    }
  };

  return (
    <div
      className="min-h-screen w-full pt-24 pb-16 px-5 sm:px-8 text-[#171717]"
      style={{
        fontFamily: "'Onest', 'IBM Plex Sans', sans-serif",
        background:
          "radial-gradient(ellipse 60% 50% at 75% 15%, rgba(255,122,47,0.07) 0%, transparent 70%), radial-gradient(ellipse 50% 40% at 20% 0%, rgba(255,255,255,0.92) 0%, transparent 70%), #f8f7f3",
      }}
    >
      <div className="max-w-2xl mx-auto">
        <div className="mb-8 space-y-3">
          <p className="flex items-center gap-2.5 text-[11px] font-medium tracking-[0.2em] uppercase text-[#74716c]">
            <span className="size-2 rounded-full bg-[#ff7a2f] shadow-[0_0_0_4px_rgba(255,122,47,0.14)]" />
            Get in touch
          </p>
          <h1 className="text-4xl sm:text-5xl font-normal tracking-[-0.035em] text-[#171717]">
            Contact <span className="text-[#ff7a2f]">us.</span>
          </h1>
          <p className="text-base text-[#74716c] leading-relaxed">
            Questions about Student AI Hub, feedback on a module, or collaboration ideas? Send us a note below.
          </p>
        </div>

        <div className="rounded-2xl border border-[#d9d6d0] bg-white/85 backdrop-blur-md p-6 sm:p-8 shadow-[0_14px_34px_-22px_rgba(90,78,62,0.28)]">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#171717] mb-1.5">
                  Name
                </label>
                <input
                  type="text"
                  name="name"
                  placeholder="Your name"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#f8f7f3] border border-[#d9d6d0] text-sm text-[#171717] placeholder-[#74716c] focus:outline-none focus:bg-white focus:border-[#ff7a2f] transition-colors"
                  value={form.name}
                  onChange={handleChange}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#171717] mb-1.5">
                  Email
                </label>
                <input
                  type="email"
                  name="email"
                  placeholder="you@example.com"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#f8f7f3] border border-[#d9d6d0] text-sm text-[#171717] placeholder-[#74716c] focus:outline-none focus:bg-white focus:border-[#ff7a2f] transition-colors"
                  value={form.email}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1.5">
                Message
              </label>
              <textarea
                name="message"
                rows={5}
                placeholder="Tell us what you're working on or how we can help..."
                className="w-full p-3.5 rounded-xl bg-[#f8f7f3] border border-[#d9d6d0] text-sm text-[#171717] placeholder-[#74716c] focus:outline-none focus:bg-white focus:border-[#ff7a2f] transition-colors resize-none"
                value={form.message}
                onChange={handleChange}
                required
              />
            </div>

            <button
              type="submit"
              disabled={status === "loading"}
              className="w-full h-12 rounded-full bg-[#171717] hover:bg-[#ff7a2f] disabled:opacity-60 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors duration-200"
            >
              {status === "loading" ? "Sending..." : "Send Message"}
              <ArrowRight className="size-4" />
            </button>
          </form>

          {status === "success" && (
            <div className="mt-5 p-3.5 rounded-xl bg-[#f0fdf4] border border-[#bbf7d0] text-[#15803d] text-sm flex items-center gap-2">
              <CheckCircle2 className="size-4 shrink-0" />
              Message sent successfully. We'll get back to you soon.
            </div>
          )}
          {status === "error" && (
            <div className="mt-5 p-3.5 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-[#dc2626] text-sm flex items-center gap-2">
              <AlertCircle className="size-4 shrink-0" />
              Something went wrong. Please try again.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ContactPage;
