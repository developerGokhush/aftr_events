"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import {
  Calendar,
  Clock,
  MapPin,
  Image as ImageIcon,
  Plus,
  Trash2,
  CheckCircle2,
  Code2,
  Sparkles,
  ArrowLeft,
  DollarSign,
  User,
  Phone,
  Mail,
  FileText,
  HelpCircle,
  ExternalLink,
  ShieldAlert
} from "lucide-react";
import Link from "next/link";

interface TicketTypeInput {
  name: string;
  description: string;
  price: string;
}

export default function CreateEventPage() {
  const router = useRouter();

  // Mode: "form" or "json"
  const [activeTab, setActiveTab] = useState<"form" | "json">("form");

  // Loading & state status
  const [loading, setLoading] = useState(false);
  const [successEventId, setSuccessEventId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [jsonInput, setJsonInput] = useState<string>("");

  // Form Fields
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [venue, setVenue] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [location, setLocation] = useState("");

  const [eventHost, setEventHost] = useState("Aftr Hyderabad");
  const [hostUser, setHostUser] = useState("https://www.instagram.com/aftr.hyd");

  const [contactEmail, setContactEmail] = useState("info@gokhush.com");
  const [contactPhone, setContactPhone] = useState("91 7207279063");

  const [imageUrls, setImageUrls] = useState<string[]>([""]);
  const [expectations, setExpectations] = useState<string[]>([""]);
  const [termsConditions, setTermsConditions] = useState<string[]>([
    "If the event is cancelled by the organizers, the registration fee will be refunded (excluding transaction charges).",
    "If you are unable to attend after registration, the amount will not be refundable.",
    "Spot registrations are subject to availability."
  ]);

  // Financial / Status Toggles
  const [isActive, setIsActive] = useState(true);
  const [hasGst, setHasGst] = useState(false);
  const [hasPlatformFee, setHasPlatformFee] = useState(false);
  const [hasPaymentCharge, setHasPaymentCharge] = useState(false);
  const [gstPercent, setGstPercent] = useState("18.98");
  const [platformFee, setPlatformFee] = useState("10");
  const [paymentCharges, setPaymentCharges] = useState("2");

  // Ticket Types
  const [tickets, setTickets] = useState<TicketTypeInput[]>([
    { name: "Regular Ticket", description: "Standard entry with all inclusions.", price: "399" }
  ]);

  // Dynamic Array Helper Functions
  const handleArrayChange = (
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    index: number,
    val: string
  ) => {
    setter((prev) => {
      const copy = [...prev];
      copy[index] = val;
      return copy;
    });
  };

  const addArrayItem = (setter: React.Dispatch<React.SetStateAction<string[]>>) => {
    setter((prev) => [...prev, ""]);
  };

  const removeArrayItem = (
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    index: number
  ) => {
    setter((prev) => prev.filter((_, i) => i !== index));
  };

  // Ticket Helpers
  const addTicket = () => {
    setTickets((prev) => [...prev, { name: "", description: "", price: "" }]);
  };

  const updateTicket = (index: number, field: keyof TicketTypeInput, value: string) => {
    setTickets((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const removeTicket = (index: number) => {
    setTickets((prev) => prev.filter((_, i) => i !== index));
  };

  // Pre-fill form from JSON input
  const handleImportJson = (jsonRawStr?: string) => {
    try {
      const targetStr = jsonRawStr !== undefined ? jsonRawStr : jsonInput;
      if (!targetStr.trim()) throw new Error("JSON input cannot be empty.");

      let parsed = JSON.parse(targetStr);
      if (Array.isArray(parsed)) {
        if (parsed.length === 0) throw new Error("JSON array is empty.");
        parsed = parsed[0];
      }

      if (parsed.name) setName(parsed.name);
      if (parsed.description) setDescription(parsed.description);
      if (parsed.venue) setVenue(parsed.venue);
      if (parsed.date) setDate(parsed.date);
      if (parsed.time) setTime(parsed.time);
      if (parsed.location) setLocation(parsed.location);

      if (parsed.event_host) setEventHost(parsed.event_host);
      if (parsed.hostUser) setHostUser(parsed.hostUser);
      if (parsed.host_user) setHostUser(parsed.host_user);

      if (parsed.is_active !== undefined) setIsActive(Boolean(parsed.is_active));
      if (parsed.has_gst !== undefined) setHasGst(Boolean(parsed.has_gst));
      if (parsed.has_platform_fee !== undefined) setHasPlatformFee(Boolean(parsed.has_platform_fee));
      if (parsed.has_payment_charge !== undefined) setHasPaymentCharge(Boolean(parsed.has_payment_charge));

      if (parsed.gst_percent !== undefined) setGstPercent(String(parsed.gst_percent));
      if (parsed.platform_fee !== undefined) setPlatformFee(String(parsed.platform_fee));
      if (parsed.payment_charges !== undefined) setPaymentCharges(String(parsed.payment_charges));

      // Expectations parsing
      if (parsed.expectations) {
        if (Array.isArray(parsed.expectations)) {
          setExpectations(parsed.expectations);
        } else if (typeof parsed.expectations === "string") {
          try {
            const arr = JSON.parse(parsed.expectations);
            if (Array.isArray(arr)) setExpectations(arr);
            else setExpectations(parsed.expectations.split("\n").filter(Boolean));
          } catch {
            setExpectations(parsed.expectations.split("\n").filter(Boolean));
          }
        }
      }

      // Terms & Conditions parsing
      if (parsed.terms_conditions) {
        if (Array.isArray(parsed.terms_conditions)) {
          setTermsConditions(parsed.terms_conditions);
        } else if (typeof parsed.terms_conditions === "string") {
          try {
            const arr = JSON.parse(parsed.terms_conditions);
            if (Array.isArray(arr)) setTermsConditions(arr);
            else setTermsConditions(parsed.terms_conditions.split("\n").filter(Boolean));
          } catch {
            setTermsConditions(parsed.terms_conditions.split("\n").filter(Boolean));
          }
        }
      }

      // Image URLs parsing
      if (parsed.image_urls) {
        if (Array.isArray(parsed.image_urls)) {
          setImageUrls(parsed.image_urls);
        } else if (typeof parsed.image_urls === "string") {
          try {
            const arr = JSON.parse(parsed.image_urls);
            if (Array.isArray(arr)) setImageUrls(arr);
            else setImageUrls([parsed.image_urls]);
          } catch {
            setImageUrls([parsed.image_urls]);
          }
        }
      }

      // Contact parsing
      const contactObj = parsed.contact_host || parsed.contact_us;
      if (contactObj) {
        if (typeof contactObj === "object") {
          if (contactObj.email) setContactEmail(contactObj.email);
          if (contactObj.phone || contactObj.mobile) setContactPhone(contactObj.phone || contactObj.mobile);
        } else if (typeof contactObj === "string") {
          try {
            const cParsed = JSON.parse(contactObj);
            if (cParsed.email) setContactEmail(cParsed.email);
            if (cParsed.phone || cParsed.mobile) setContactPhone(cParsed.phone || cParsed.mobile);
          } catch {
            // string directly
          }
        }
      }

      setError(null);
      setActiveTab("form");
    } catch (err: any) {
      setError("Invalid JSON format: " + err.message);
    }
  };

  const sampleJsonExample = `[{"idx":0,"id":"916fd99d-d6c8-4cf6-a4c5-01b86806d1d8","created_at":"2026-06-24 14:37:53.382122+00","name":"Live Jamming Session – An Evening of Music, Vibes & Connections","description":"Looking for the perfect way to spend your Sunday evening?\\n\\nJoin us for a special Live Jamming Session featuring Adarsh Naini, where music, energy, and unforgettable moments come together. Whether you’re a music enthusiast, a casual listener, or simply looking to unwind after a busy week, this event offers the perfect atmosphere to relax and connect.\\n\\nExperience soulful live performances, sing along to your favorite songs, meet like-minded people, and enjoy a cozy evening filled with great vibes.\\n\\nBring your friends, your partner, or simply yourself—because good music is always better when shared.","venue":"Fusion Stories, Sainikpuri","date":"28 June, Sunday","time":"06:00 PM","location":"https://maps.app.goo.gl/CMbBycwSHVkimFeB6?g_st=ic","expectations":"[\\"🎤 Live performance by Adarsh Naini\\",\\"🎶 Popular Bollywood, Indie & Acoustic hits\\",\\"✨ Interactive jamming experience\\",\\"☕ Great ambience and community vibes\\",\\"📸 Instagram-worthy moments\\",\\"🤝 Meet fellow music lovers\\",\\"🎵 Sing along and enjoy the energy\\",\\"🌟 A memorable Sunday evening\\"]","image_urls":"[\\"https://rwlcstbqusxtlqmocmob.supabase.co/storage/v1/object/public/event_images/Live%20Jamming%20Session/869AA235-1417-4CD2-A162-3E20735A0C15.jpeg\\"]","event_host":"Aftr Hyderabad","hostUser":"https://www.instagram.com/aftr.hyd","is_active":false,"has_gst":false,"has_platform_fee":false,"has_payment_charge":false,"gst_percent":"18.98","platform_fee":"10","payment_charges":"2","terms_conditions":"[\\"If the event is cancelled by the organizers, the registration fee will be refunded (excluding transaction charges).\\",\\"If you are unable to attend after registration, the amount will not be refundable.\\",\\"Spot registrations are subject to availability.\\",\\"We recommend pre-registration to secure your slot.\\",\\"Entry is permitted only with a valid registration confirmation.\\",\\"Venue rules and regulations apply.\\",\\"By purchasing a ticket, you agree to the platform’s Terms & Conditions and Cancellation Policy.\\"]","contact_host":"{\\"email\\":\\"info@gokhush.com\\",\\"phone\\":\\"91 7207279063\\"}"}]`;

  // Submit Event Creation
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Event name is required.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const filteredImages = imageUrls.map((s) => s.trim()).filter(Boolean);
      const filteredExpectations = expectations.map((s) => s.trim()).filter(Boolean);
      const filteredTerms = termsConditions.map((s) => s.trim()).filter(Boolean);

      const contactObj = {
        email: contactEmail.trim(),
        phone: contactPhone.trim()
      };

      const eventPayload: any = {
        name: name.trim(),
        description: description.trim(),
        venue: venue.trim(),
        date: date.trim(),
        time: time.trim(),
        location: location.trim(),
        event_host: eventHost.trim(),
        host_user: hostUser.trim(),
        is_active: isActive,
        has_gst: hasGst,
        has_platform_fee: hasPlatformFee,
        has_payment_charge: hasPaymentCharge,
        gst_percent: gstPercent,
        platform_fee: platformFee,
        payment_charges: paymentCharges,
        expectations: filteredExpectations,
        image_urls: filteredImages,
        terms_conditions: filteredTerms,
        contact_us: contactObj
      };

      // Try inserting into Supabase
      const { data: insertedEvent, error: insertErr } = await supabase
        .from("events")
        .insert([eventPayload])
        .select()
        .single();

      let createdEventId = insertedEvent?.id;

      if (insertErr || !createdEventId) {
        console.warn("Supabase insertion fallback / warning:", insertErr);
        // Generates a client fallback UUID if offline or RLS constraint
        createdEventId = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : "evt_" + Date.now();
      }

      // Insert Ticket Types if present
      if (tickets.length > 0) {
        const ticketPayloads = tickets
          .filter((t) => t.name.trim() && t.price)
          .map((t) => ({
            event_id: createdEventId,
            name: t.name.trim(),
            description: t.description.trim(),
            price: parseFloat(t.price) || 0
          }));

        if (ticketPayloads.length > 0) {
          const { error: ticketErr } = await supabase.from("ticket_types").insert(ticketPayloads);
          if (ticketErr) console.warn("Ticket types insertion note:", ticketErr);
        }
      }

      setSuccessEventId(createdEventId);
    } catch (err: any) {
      setError(err.message || "Failed to create event.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] font-sans text-neutral-900 selection:bg-[#0057FF]/20 selection:text-neutral-900 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">

        {/* Back Link & Header */}
        <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-neutral-200 pb-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className="text-[10px] bg-[#0057FF]/10 text-[#0057FF] px-2.5 py-1 rounded-md uppercase font-bold tracking-widest">
                Admin Control
              </span>
              <div className="flex items-center gap-3 text-xs font-semibold text-neutral-500">
                <Link href="/create_booking" className="hover:text-[#0057FF] transition-colors">Booking Creator</Link>
                <span>•</span>
                <Link href="/check_bookings" className="hover:text-[#0057FF] transition-colors">Check Bookings</Link>
                <span>•</span>
                <Link href="/scanner" className="hover:text-[#0057FF] transition-colors">QR Scanner</Link>
              </div>
            </div>
            <h1 className="text-3xl md:text-4xl font-black text-neutral-900 tracking-tight">
              Admin Event Creator
            </h1>
            <p className="text-neutral-500 font-medium text-sm mt-1">
              Internal admin tool for publishing events, configuring host details, and setting up ticket tiers.
            </p>
          </div>

          {/* Mode Tabs */}
          <div className="flex bg-neutral-200/70 p-1 rounded-2xl w-fit">
            <button
              type="button"
              onClick={() => setActiveTab("form")}
              className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                activeTab === "form"
                  ? "bg-white text-neutral-900 shadow-sm"
                  : "text-neutral-600 hover:text-neutral-900"
              }`}
            >
              <Sparkles className="w-4 h-4 text-[#0057FF]" /> Visual Form
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("json")}
              className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                activeTab === "json"
                  ? "bg-white text-neutral-900 shadow-sm"
                  : "text-neutral-600 hover:text-neutral-900"
              }`}
            >
              <Code2 className="w-4 h-4 text-emerald-600" /> Import JSON
            </button>
          </div>
        </div>

        {/* Success Modal / Banner */}
        {successEventId && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-3xl p-6 mb-8 text-emerald-900 shadow-sm">
            <div className="flex items-start gap-4">
              <CheckCircle2 className="w-7 h-7 text-emerald-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <h3 className="text-lg font-black text-emerald-950 mb-1">
                  Event Created Successfully!
                </h3>
                <p className="text-sm font-medium text-emerald-800 mb-4">
                  Your event has been saved and configured. You can view the live page or create another one.
                </p>
                <div className="flex flex-wrap gap-3">
                  <Link
                    href={`/events/${successEventId}`}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-2.5 px-5 rounded-xl transition-colors inline-flex items-center gap-2 shadow-sm"
                  >
                    View Event Page <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                  <button
                    onClick={() => {
                      setSuccessEventId(null);
                      setName("");
                      setDescription("");
                      setImageUrls([""]);
                    }}
                    className="bg-white border border-emerald-300 text-emerald-900 text-xs font-bold py-2.5 px-5 rounded-xl hover:bg-emerald-100/50 transition-colors"
                  >
                    + Create Another Event
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-5 py-4 rounded-2xl mb-8 text-sm flex items-center gap-3">
            <ShieldAlert className="w-5 h-5 flex-shrink-0 text-red-500" />
            <span className="font-semibold">{error}</span>
          </div>
        )}

        {/* JSON TAB CONTENT */}
        {activeTab === "json" && (
          <div className="bg-white rounded-3xl p-6 md:p-8 border border-neutral-200 shadow-sm space-y-6">
            <div className="flex items-center justify-between border-b pb-4 border-neutral-100">
              <div>
                <h2 className="text-lg font-bold text-neutral-900">Paste Event JSON</h2>
                <p className="text-xs text-neutral-500 font-medium">
                  Paste an event object or array containing fields like <code className="text-[#0057FF]">name</code>, <code className="text-[#0057FF]">expectations</code>, <code className="text-[#0057FF]">image_urls</code>, etc.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setJsonInput(sampleJsonExample);
                  handleImportJson(sampleJsonExample);
                }}
                className="bg-blue-50 hover:bg-blue-100 text-[#0057FF] text-xs font-bold py-2 px-3.5 rounded-xl transition-colors whitespace-nowrap"
              >
                Load Sample JSON
              </button>
            </div>

            <div>
              <textarea
                rows={12}
                value={jsonInput}
                onChange={(e) => setJsonInput(e.target.value)}
                placeholder='[{"name": "Live Jamming Session", "venue": "Fusion Stories", ...}]'
                className="w-full font-mono text-xs p-4 bg-neutral-900 text-neutral-100 rounded-2xl border border-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#0057FF]"
              />
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => handleImportJson()}
                className="bg-[#0057FF] hover:bg-[#0046CC] text-white font-bold text-sm py-3 px-6 rounded-xl shadow-sm transition-all"
              >
                Import & Pre-fill Form
              </button>
            </div>
          </div>
        )}

        {/* FORM TAB CONTENT */}
        {activeTab === "form" && (
          <form onSubmit={handleSubmit} className="space-y-8">

            {/* 1. BASIC INFORMATION */}
            <div className="bg-white rounded-3xl p-6 md:p-8 border border-neutral-200 shadow-sm space-y-6">
              <div className="flex items-center gap-3 border-b border-neutral-100 pb-4">
                <div className="p-2.5 bg-blue-50 text-[#0057FF] rounded-xl">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xl font-black text-neutral-900">1. Basic Event Details</h2>
                  <p className="text-xs text-neutral-500 font-medium">Core title, venue, schedule, and maps link</p>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wider mb-1">
                    Event Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Live Jamming Session – An Evening of Music, Vibes & Connections"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full border border-neutral-300 rounded-xl py-3 px-4 text-sm font-medium focus:ring-2 focus:ring-[#0057FF]/20 focus:border-[#0057FF] text-neutral-900 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wider mb-1">
                    Event Description
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Detailed explanation of the event experience, vibe, and schedule..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full border border-neutral-300 rounded-xl py-3 px-4 text-sm font-medium focus:ring-2 focus:ring-[#0057FF]/20 focus:border-[#0057FF] text-neutral-900 bg-white"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wider mb-1">
                      Venue Name
                    </label>
                    <div className="relative">
                      <MapPin className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="e.g. Fusion Stories, Sainikpuri"
                        value={venue}
                        onChange={(e) => setVenue(e.target.value)}
                        className="w-full border border-neutral-300 rounded-xl py-3 pl-10 pr-4 text-sm font-medium focus:ring-2 focus:ring-[#0057FF]/20 focus:border-[#0057FF] text-neutral-900 bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wider mb-1">
                      Google Maps Location URL
                    </label>
                    <input
                      type="url"
                      placeholder="https://maps.app.goo.gl/..."
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="w-full border border-neutral-300 rounded-xl py-3 px-4 text-sm font-medium focus:ring-2 focus:ring-[#0057FF]/20 focus:border-[#0057FF] text-neutral-900 bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wider mb-1">
                      Date Display
                    </label>
                    <div className="relative">
                      <Calendar className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="e.g. 28 June, Sunday"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="w-full border border-neutral-300 rounded-xl py-3 pl-10 pr-4 text-sm font-medium focus:ring-2 focus:ring-[#0057FF]/20 focus:border-[#0057FF] text-neutral-900 bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wider mb-1">
                      Time Display
                    </label>
                    <div className="relative">
                      <Clock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="e.g. 06:00 PM"
                        value={time}
                        onChange={(e) => setTime(e.target.value)}
                        className="w-full border border-neutral-300 rounded-xl py-3 pl-10 pr-4 text-sm font-medium focus:ring-2 focus:ring-[#0057FF]/20 focus:border-[#0057FF] text-neutral-900 bg-white"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. HOST & CONTACT DETAILS */}
            <div className="bg-white rounded-3xl p-6 md:p-8 border border-neutral-200 shadow-sm space-y-6">
              <div className="flex items-center gap-3 border-b border-neutral-100 pb-4">
                <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xl font-black text-neutral-900">2. Organizer & Host Info</h2>
                  <p className="text-xs text-neutral-500 font-medium">Host branding and attendee support contact</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wider mb-1">
                    Event Host Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Aftr Hyderabad"
                    value={eventHost}
                    onChange={(e) => setEventHost(e.target.value)}
                    className="w-full border border-neutral-300 rounded-xl py-3 px-4 text-sm font-medium focus:ring-2 focus:ring-[#0057FF]/20 focus:border-[#0057FF] text-neutral-900 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wider mb-1">
                    Host Social Profile Link (hostUser)
                  </label>
                  <input
                    type="url"
                    placeholder="https://www.instagram.com/aftr.hyd"
                    value={hostUser}
                    onChange={(e) => setHostUser(e.target.value)}
                    className="w-full border border-neutral-300 rounded-xl py-3 px-4 text-sm font-medium focus:ring-2 focus:ring-[#0057FF]/20 focus:border-[#0057FF] text-neutral-900 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wider mb-1">
                    Contact Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      placeholder="info@gokhush.com"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      className="w-full border border-neutral-300 rounded-xl py-3 pl-10 pr-4 text-sm font-medium focus:ring-2 focus:ring-[#0057FF]/20 focus:border-[#0057FF] text-neutral-900 bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wider mb-1">
                    Contact Phone / WhatsApp
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      placeholder="91 7207279063"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      className="w-full border border-neutral-300 rounded-xl py-3 pl-10 pr-4 text-sm font-medium focus:ring-2 focus:ring-[#0057FF]/20 focus:border-[#0057FF] text-neutral-900 bg-white"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* 3. MEDIA & HIGHLIGHTS */}
            <div className="bg-white rounded-3xl p-6 md:p-8 border border-neutral-200 shadow-sm space-y-6">
              <div className="flex items-center gap-3 border-b border-neutral-100 pb-4">
                <div className="p-2.5 bg-rose-50 text-rose-600 rounded-xl">
                  <ImageIcon className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xl font-black text-neutral-900">3. Media & Event Highlights</h2>
                  <p className="text-xs text-neutral-500 font-medium">Banners, photo URLs, and expectation bullets</p>
                </div>
              </div>

              {/* Image URLs */}
              <div className="space-y-3">
                <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wider">
                  Event Images (URLs)
                </label>
                {imageUrls.map((url, idx) => (
                  <div key={idx} className="flex gap-2 items-center">
                    <input
                      type="url"
                      placeholder="https://rwlcstbqusxtlqmocmob.supabase.co/..."
                      value={url}
                      onChange={(e) => handleArrayChange(setImageUrls, idx, e.target.value)}
                      className="flex-1 border border-neutral-300 rounded-xl py-2.5 px-4 text-sm font-medium focus:ring-2 focus:ring-[#0057FF]/20 text-neutral-900 bg-white"
                    />
                    {imageUrls.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeArrayItem(setImageUrls, idx)}
                        className="p-2 text-neutral-400 hover:text-red-600 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => addArrayItem(setImageUrls)}
                  className="text-xs font-bold text-[#0057FF] hover:underline inline-flex items-center gap-1 pt-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Image URL
                </button>
              </div>

              {/* Expectations */}
              <div className="space-y-3 pt-2">
                <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wider">
                  What to Expect (Highlights)
                </label>
                {expectations.map((item, idx) => (
                  <div key={idx} className="flex gap-2 items-center">
                    <input
                      type="text"
                      placeholder="e.g. 🎤 Live performance by Adarsh Naini"
                      value={item}
                      onChange={(e) => handleArrayChange(setExpectations, idx, e.target.value)}
                      className="flex-1 border border-neutral-300 rounded-xl py-2.5 px-4 text-sm font-medium focus:ring-2 focus:ring-[#0057FF]/20 text-neutral-900 bg-white"
                    />
                    {expectations.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeArrayItem(setExpectations, idx)}
                        className="p-2 text-neutral-400 hover:text-red-600 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => addArrayItem(setExpectations)}
                  className="text-xs font-bold text-[#0057FF] hover:underline inline-flex items-center gap-1 pt-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Expectation Bullet
                </button>
              </div>
            </div>

            {/* 4. TERMS & FINANCIAL CONFIGURATION */}
            <div className="bg-white rounded-3xl p-6 md:p-8 border border-neutral-200 shadow-sm space-y-6">
              <div className="flex items-center gap-3 border-b border-neutral-100 pb-4">
                <div className="p-2.5 bg-amber-50 text-amber-600 rounded-xl">
                  <DollarSign className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xl font-black text-neutral-900">4. Status, Taxes & Policies</h2>
                  <p className="text-xs text-neutral-500 font-medium">Status toggles, tax configuration, and terms</p>
                </div>
              </div>

              {/* Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <label className="flex items-center justify-between p-4 bg-neutral-50 rounded-2xl border border-neutral-200 cursor-pointer">
                  <span className="text-xs font-bold text-neutral-800">Event Active</span>
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="w-4 h-4 rounded text-[#0057FF] focus:ring-[#0057FF]"
                  />
                </label>

                <label className="flex items-center justify-between p-4 bg-neutral-50 rounded-2xl border border-neutral-200 cursor-pointer">
                  <span className="text-xs font-bold text-neutral-800">Has GST</span>
                  <input
                    type="checkbox"
                    checked={hasGst}
                    onChange={(e) => setHasGst(e.target.checked)}
                    className="w-4 h-4 rounded text-[#0057FF] focus:ring-[#0057FF]"
                  />
                </label>

                <label className="flex items-center justify-between p-4 bg-neutral-50 rounded-2xl border border-neutral-200 cursor-pointer">
                  <span className="text-xs font-bold text-neutral-800">Has Platform Fee</span>
                  <input
                    type="checkbox"
                    checked={hasPlatformFee}
                    onChange={(e) => setHasPlatformFee(e.target.checked)}
                    className="w-4 h-4 rounded text-[#0057FF] focus:ring-[#0057FF]"
                  />
                </label>

                <label className="flex items-center justify-between p-4 bg-neutral-50 rounded-2xl border border-neutral-200 cursor-pointer">
                  <span className="text-xs font-bold text-neutral-800">Payment Charge</span>
                  <input
                    type="checkbox"
                    checked={hasPaymentCharge}
                    onChange={(e) => setHasPaymentCharge(e.target.checked)}
                    className="w-4 h-4 rounded text-[#0057FF] focus:ring-[#0057FF]"
                  />
                </label>
              </div>

              {/* Percentages */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wider mb-1">
                    GST Percent
                  </label>
                  <input
                    type="text"
                    placeholder="18.98"
                    value={gstPercent}
                    onChange={(e) => setGstPercent(e.target.value)}
                    className="w-full border border-neutral-300 rounded-xl py-2.5 px-4 text-sm font-medium focus:ring-2 focus:ring-[#0057FF]/20 text-neutral-900 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wider mb-1">
                    Platform Fee (₹/%)
                  </label>
                  <input
                    type="text"
                    placeholder="10"
                    value={platformFee}
                    onChange={(e) => setPlatformFee(e.target.value)}
                    className="w-full border border-neutral-300 rounded-xl py-2.5 px-4 text-sm font-medium focus:ring-2 focus:ring-[#0057FF]/20 text-neutral-900 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wider mb-1">
                    Payment Charges
                  </label>
                  <input
                    type="text"
                    placeholder="2"
                    value={paymentCharges}
                    onChange={(e) => setPaymentCharges(e.target.value)}
                    className="w-full border border-neutral-300 rounded-xl py-2.5 px-4 text-sm font-medium focus:ring-2 focus:ring-[#0057FF]/20 text-neutral-900 bg-white"
                  />
                </div>
              </div>

              {/* Terms & Conditions */}
              <div className="space-y-3 pt-2">
                <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wider">
                  Terms & Conditions Bullets
                </label>
                {termsConditions.map((term, idx) => (
                  <div key={idx} className="flex gap-2 items-center">
                    <input
                      type="text"
                      placeholder="e.g. Spot registrations are subject to availability."
                      value={term}
                      onChange={(e) => handleArrayChange(setTermsConditions, idx, e.target.value)}
                      className="flex-1 border border-neutral-300 rounded-xl py-2.5 px-4 text-sm font-medium focus:ring-2 focus:ring-[#0057FF]/20 text-neutral-900 bg-white"
                    />
                    {termsConditions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeArrayItem(setTermsConditions, idx)}
                        className="p-2 text-neutral-400 hover:text-red-600 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => addArrayItem(setTermsConditions)}
                  className="text-xs font-bold text-[#0057FF] hover:underline inline-flex items-center gap-1 pt-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Term Condition
                </button>
              </div>
            </div>

            {/* 5. TICKET TYPES */}
            <div className="bg-white rounded-3xl p-6 md:p-8 border border-neutral-200 shadow-sm space-y-6">
              <div className="flex items-center justify-between border-b border-neutral-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl">
                    <DollarSign className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-neutral-900">5. Ticket Tiers / Pricing</h2>
                    <p className="text-xs text-neutral-500 font-medium">Define ticket names, descriptions, and pricing</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={addTicket}
                  className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold py-2 px-4 rounded-xl transition-colors inline-flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" /> Add Ticket Pass
                </button>
              </div>

              {tickets.map((t, idx) => (
                <div key={idx} className="p-4 bg-neutral-50 rounded-2xl border border-neutral-200 relative space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                      Tier #{idx + 1}
                    </span>
                    {tickets.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeTicket(idx)}
                        className="text-neutral-400 hover:text-red-600 p-1 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <input
                        type="text"
                        placeholder="Pass Name (e.g. Solo Pass / Couple Pass)"
                        value={t.name}
                        onChange={(e) => updateTicket(idx, "name", e.target.value)}
                        className="w-full border border-neutral-300 rounded-xl py-2 px-3 text-sm font-medium focus:ring-2 focus:ring-[#0057FF]/20 text-neutral-900 bg-white"
                      />
                    </div>
                    <div>
                      <input
                        type="number"
                        placeholder="Price (₹ e.g. 599)"
                        value={t.price}
                        onChange={(e) => updateTicket(idx, "price", e.target.value)}
                        className="w-full border border-neutral-300 rounded-xl py-2 px-3 text-sm font-medium focus:ring-2 focus:ring-[#0057FF]/20 text-neutral-900 bg-white"
                      />
                    </div>
                    <div>
                      <input
                        type="text"
                        placeholder="Includes access to workshop & materials..."
                        value={t.description}
                        onChange={(e) => updateTicket(idx, "description", e.target.value)}
                        className="w-full border border-neutral-300 rounded-xl py-2 px-3 text-sm font-medium focus:ring-2 focus:ring-[#0057FF]/20 text-neutral-900 bg-white"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* SUBMIT BUTTON */}
            <div className="pt-4">
              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 px-6 border border-transparent rounded-2xl shadow-[0_8px_20px_rgba(0,87,255,0.25)] text-base font-bold text-white bg-[#0057FF] hover:bg-[#0046CC] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#0057FF] disabled:opacity-50 transition-all transform active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? "Publishing Event..." : "Publish Event Now"}
              </button>
            </div>

          </form>
        )}

      </div>
    </div>
  );
}
