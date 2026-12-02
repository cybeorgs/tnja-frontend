"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, BadgeCheck, ExternalLink, Fingerprint, Loader2, Pencil, ShieldCheck, Sparkles } from "lucide-react";
import FileUpload from "@/components/common/FileUpload";
import { useAadhaarDigilocker, type AadhaarDetails } from "@/components/features/registers/useAadhaarDigilocker";
import OtpVerificationField, { useOtpVerification } from "@/components/features/registers/OtpVerificationField";
import { usePincodeLookup, PincodeHint } from "@/components/features/registers/usePincodeLookup";
import OnboardingShell from "./OnboardingShell";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:9000/api";
const auth = (): Record<string, string> => ({ Authorization: `Bearer ${localStorage.getItem("token")}` });

interface Profile {
  fullName: string; fatherName: string; gender: string; dob: string; bloodGroup: string;
  mobileNumber: string; emergencyMobileNumber: string; email: string; aadhaarNumber: string;
  // Address as per Aadhaar
  addressHouse: string; addressStreet: string; addressLandmark: string; addressLocality: string;
  city: string; addressPincode: string; state: string; districtId: string; talukId: string;
  // Residential address, when different
  resHouse: string; resStreet: string; resLocality: string; resCity: string; resPincode: string; resDistrict: string;
  institutionType: string; schoolName: string; grade: string; degreeDepartment: string;
  profilePhoto: string; height: string; weight: string;
}
type Field = keyof Profile;
interface Onboarding {
  profile: Profile; missing: Field[]; aadhaarVerified: boolean; residentialSameAsAadhaar: boolean;
  /** Mobile must be confirmed by SMS OTP (false only when SMS verification isn't set up on the server) */
  mobileOtpRequired: boolean;
  club: string | null; coach: string | null;
}
type Place = { id: string; name: string };

const BLOOD_GROUPS = ["O+ve", "O-ve", "A+ve", "A-ve", "B+ve", "B-ve", "AB+ve", "AB-ve"];
const STANDARDS = Array.from({ length: 12 }, (_, i) => `${i + 1}${["st", "nd", "rd"][i] ?? "th"} Standard`);
const YEARS = ["1st Year", "2nd Year", "3rd Year", "4th Year", "5th Year"];
const digits = (v: string, max: number) => v.replace(/\D/g, "").slice(0, max);

// Module level (not inside CompleteProfile) so React keeps the same component between renders and inputs keep focus.
function Section({ title, note, children }: { title: string; note?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="border-t border-slate-200 pt-8">
      <h2 className="text-base font-black text-slate-900">{title}</h2>
      {note && <p className="mt-1 text-sm text-slate-500">{note}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

const inputClass = (missing: boolean) =>
  `w-full px-4 py-3 rounded-xl border bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#FF7400] focus:ring-2 focus:ring-[#FF7400]/20 ${missing ? "border-amber-400" : "border-slate-300"}`;

/**
 * Imported players: review the details the import stored, fill in what's missing, verify mobile (SMS OTP)
 * and Aadhaar (DigiLocker). Saving moves them on to the membership fee.
 */
export default function CompleteProfile({ onDone }: { onDone: () => void }) {
  const [data, setData] = useState<Onboarding | null>(null);
  const [form, setForm] = useState<Profile | null>(null);
  const [sameAsAadhaar, setSameAsAadhaar] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [districts, setDistricts] = useState<Place[]>([]);
  const [taluks, setTaluks] = useState<Place[]>([]);
  const [changingEmail, setChangingEmail] = useState(false);
  const [filledFromAadhaar, setFilledFromAadhaar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ text: string; field?: string } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // A verified Aadhaar fills "Address as per Aadhaar" from the Aadhaar itself (the pincode then sets district and taluk).
  const fillFromAadhaar = (details: AadhaarDetails) => {
    const a = details.address;
    if (!a) return;
    setForm((prev) => prev && {
      ...prev,
      addressHouse: a.house || prev.addressHouse,
      addressStreet: a.street || "",
      addressLandmark: a.landmark || "",
      addressLocality: a.locality || "",
      city: a.vtc || a.postOffice || prev.city,
      addressPincode: a.pincode && /^\d{6}$/.test(a.pincode) ? a.pincode : prev.addressPincode,
      state: a.state || prev.state,
    });
    setFilledFromAadhaar(true);
  };
  const digilocker = useAadhaarDigilocker({ startPath: "/players/me/aadhaar/digilocker/start", withAuth: true, onVerified: fillFromAadhaar });
  // The number DigiLocker was started for: editing the number afterwards needs a new verification.
  const [verifiedAadhaar, setVerifiedAadhaar] = useState("");
  const emailOtp = useOtpVerification("email");
  const mobileOtp = useOtpVerification("mobile");

  useEffect(() => {
    fetch(`${API_BASE}/players/me/onboarding`, { headers: auth() })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error || "Could not load your details");
        setData(body);
        setForm(body.profile);
        setSameAsAadhaar(body.residentialSameAsAadhaar ?? true);
      })
      .catch((err: Error) => setLoadError(err.message));
    fetch(`${API_BASE}/districts`).then((r) => (r.ok ? r.json() : [])).then(setDistricts).catch(() => {});
  }, []);

  const districtId = form?.districtId;
  useEffect(() => {
    if (!districtId) return;
    fetch(`${API_BASE}/districts/${districtId}/taluks`).then((r) => (r.ok ? r.json() : [])).then(setTaluks).catch(() => setTaluks([]));
  }, [districtId]);

  // The Aadhaar pincode fills in district, taluk (when it maps to just one) and city (when it has just one post office;
  // otherwise its post offices are offered as suggestions). It also runs on the imported pincode when the page
  // opens (the hook starts with "" before the details load), since imports often carry a default district.
  const [postOffices, setPostOffices] = useState<string[]>([]);
  const { hint: pincodeHint, clearHint: clearPincodeHint } = usePincodeLookup(form?.addressPincode ?? "", (match, onlyTaluk) => {
    const offices = match.postOffices ?? [];
    setPostOffices(offices);
    setForm((prev) => prev && {
      ...prev,
      districtId: match.district.id,
      talukId: onlyTaluk?.id ?? (prev.districtId === match.district.id && match.taluks.some((t) => t.id === prev.talukId) ? prev.talukId : ""),
      city: prev.city || (offices.length === 1 ? offices[0]! : ""),
    });
  });
  // The residential pincode fills in its district (shown) and suggests the town.
  const [resPostOffices, setResPostOffices] = useState<string[]>([]);
  const { hint: resPincodeHint } = usePincodeLookup(form?.resPincode ?? "", (match) => {
    const offices = match.postOffices ?? [];
    setResPostOffices(offices);
    setForm((prev) => prev && { ...prev, resDistrict: match.district.name, resCity: prev.resCity || (offices.length === 1 ? offices[0]! : "") });
  });

  if (loadError) {
    return (
      <OnboardingShell step={0}>
        <div className="max-w-md text-center space-y-4 self-center">
          <div className="mx-auto w-fit p-4 bg-red-50 text-red-600 rounded-full"><AlertCircle size={32} /></div>
          <p className="text-slate-600">{loadError}</p>
          <button onClick={() => window.location.reload()} className="px-6 py-2 bg-[#FF7400] text-white rounded-lg font-bold">Try again</button>
        </div>
      </OnboardingShell>
    );
  }
  if (!data || !form) {
    return (
      <OnboardingShell step={0}>
        <Loader2 className="w-10 h-10 text-[#FF7400] animate-spin self-center" />
      </OnboardingShell>
    );
  }

  const original = data.profile;
  const wasMissing = (f: Field) => data.missing.includes(f);
  const set = (f: Field, v: string) => setForm((prev) => (prev ? { ...prev, [f]: v } : prev));
  const onInput = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => set(e.target.name as Field, e.target.value);

  const aadhaarChanged = form.aadhaarNumber !== original.aadhaarNumber;
  const aadhaarOk = (data.aadhaarVerified && !aadhaarChanged) || (digilocker.verified && verifiedAadhaar === form.aadhaarNumber);
  const emailChanged = form.email.trim().toLowerCase() !== original.email.trim().toLowerCase();
  // A player with no email on record, or who chose to change it, verifies the new one by OTP.
  const emailNeedsOtp = !original.email || changingEmail;
  const missingCount = data.missing.length;

  const changeAadhaar = (value: string) => {
    set("aadhaarNumber", digits(value, 12));
    if (digilocker.verified || digilocker.loading) digilocker.cancel();
  };

  const scrollTo = (field: string) =>
    formRef.current?.querySelector<HTMLElement>(`[name="${field}"], [data-field="${field}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  const fail = (text: string, field: string) => {
    setError({ text, field });
    scrollTo(field);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!form.profilePhoto) return fail("Please upload your photo.", "profilePhoto");
    if (data.mobileOtpRequired && !mobileOtp.verified) return fail("Please verify your mobile number with the OTP.", "mobileNumber");
    if (form.emergencyMobileNumber && form.emergencyMobileNumber === form.mobileNumber) {
      return fail("The emergency number must be different from your own mobile number.", "emergencyMobileNumber");
    }
    if (emailChanged && !emailOtp.verified) return fail("Please verify your email address with the OTP.", "email");
    if (!aadhaarOk) return fail("Please verify your Aadhaar through DigiLocker.", "aadhaarNumber");

    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/players/me/onboarding`, {
        method: "PUT",
        headers: { ...auth(), "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          residentialSameAsAadhaar: sameAsAadhaar,
          aadhaarVerificationToken: digilocker.verificationToken || undefined,
          emailVerificationToken: emailOtp.verificationToken || undefined,
          mobileVerificationToken: mobileOtp.verificationToken || undefined,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw Object.assign(new Error(body.error || "Could not save your details"), { field: body.field });
      onDone();
    } catch (err) {
      const field = (err as { field?: string }).field;
      setError({ text: (err as Error).message, field });
      if (field) scrollTo(field);
    } finally {
      setSaving(false);
    }
  };

  // Plain render helpers, called as functions (not <Components/>), so inputs aren't remounted on every keystroke.
  const Label = ({ f, children, optional }: { f?: Field; children: React.ReactNode; optional?: boolean }) => (
    <label className="flex items-center gap-2 text-xs font-bold text-slate-700 mb-1.5">
      {children}{!optional && <span className="text-red-500">*</span>}
      {optional && <span className="font-normal text-slate-400">(optional)</span>}
      {f && wasMissing(f) && !form[f] && !optional && <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700">Missing</span>}
    </label>
  );
  const Text = ({ f, label, type = "text", optional, hint, ...rest }: { f: Field; label: string; type?: string; optional?: boolean; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) => (
    <div>
      {Label({ f, optional, children: label })}
      <input name={f} type={type} value={form[f]} onChange={onInput} required={!optional} className={inputClass(!optional && wasMissing(f) && !form[f])} {...rest} />
      {hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
    </div>
  );
  const Select = ({ f, label, options }: { f: Field; label: string; options: { value: string; label: string }[] }) => (
    <div>
      {Label({ f, children: label })}
      <select name={f} value={form[f]} onChange={onInput} required className={inputClass(wasMissing(f) && !form[f])}>
        <option value="">Select</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );

  return (
    <OnboardingShell step={0}>
      <form ref={formRef} onSubmit={submit} className="w-full max-w-3xl space-y-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900">Check your details</h1>
          <p className="text-slate-500 mt-2">
            These are the details TNJA holds for you. Correct anything that&apos;s wrong
            {missingCount > 0 ? <>, and fill in the <strong className="text-amber-700">{missingCount} missing</strong> {missingCount === 1 ? "field" : "fields"}</> : ""}.
          </p>
          {(data.club || data.coach) && (
            <p className="text-sm text-slate-500 mt-2">
              {data.club && <>Club: <strong className="text-slate-700">{data.club}</strong></>}
              {data.club && data.coach && " · "}
              {data.coach && <>Coach: <strong className="text-slate-700">{data.coach}</strong></>}
            </p>
          )}
        </div>

        <Section title="Personal details">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px] gap-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 content-start">
              <div className="sm:col-span-2">{Text({ f: "fullName", label: "Full name (as in Aadhaar)" })}</div>
              <div className="sm:col-span-2">{Text({ f: "fatherName", label: "Father's name" })}</div>
              {Select({ f: "gender", label: "Gender", options: [{ value: "MALE", label: "Male" }, { value: "FEMALE", label: "Female" }] })}
              {Text({ f: "dob", label: "Date of birth", type: "date", max: new Date().toISOString().slice(0, 10) })}
              {Select({ f: "bloodGroup", label: "Blood group", options: BLOOD_GROUPS.map((b) => ({ value: b, label: b })) })}
            </div>
            <div data-field="profilePhoto">
              <div className={`rounded-xl ${wasMissing("profilePhoto") && !form.profilePhoto ? "ring-2 ring-amber-300 p-2" : ""}`}>
                <FileUpload label="Photo" required layout="passport" accept="image/*" helperText="JPG, PNG or WEBP, up to 5 MB"
                  value={form.profilePhoto} onChange={(url) => set("profilePhoto", url)} />
              </div>
              <ul className="mt-3 space-y-1 text-xs text-slate-500 list-disc pl-4">
                <li>Recent <strong className="text-slate-700">passport-size</strong> photo</li>
                <li>Plain <strong className="text-slate-700">white or blue</strong> background</li>
                <li>Face clearly visible, looking straight ahead</li>
                <li>No cap, sunglasses or filters</li>
              </ul>
            </div>
          </div>
        </Section>

        <Section title="Contact">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <OtpVerificationField label="Mobile number" name="mobileNumber" placeholder="10-digit mobile number"
                value={form.mobileNumber} onChange={(e) => set("mobileNumber", digits(e.target.value, 10))} otp={mobileOtp} />
              {!mobileOtp.verified && (
                <p className="mt-1.5 text-xs text-slate-500">
                  {original.mobileNumber ? "Check this is your number (or a parent's), then verify it with the OTP we send by SMS." : "Enter your mobile number and verify it with the OTP we send by SMS."}
                </p>
              )}
            </div>
            <div className="sm:col-span-2 sm:max-w-sm">
              {Text({
                f: "emergencyMobileNumber", label: "Emergency mobile number", inputMode: "numeric", maxLength: 10, placeholder: "10-digit mobile number",
                hint: "A parent or guardian we can call in an emergency. Must be different from your mobile number.",
                onChange: (e) => set("emergencyMobileNumber", digits(e.target.value, 10)),
              })}
            </div>
            <div className="sm:col-span-2">
              {emailNeedsOtp ? (
                <>
                  <OtpVerificationField label="Email address" name="email" placeholder="you@example.com"
                    value={form.email} onChange={onInput} otp={emailOtp} />
                  {changingEmail && (
                    <button type="button" onClick={() => { setChangingEmail(false); set("email", original.email); emailOtp.reset(); }}
                      className="mt-1.5 text-xs font-bold text-slate-500 hover:underline">
                      Keep {original.email}
                    </button>
                  )}
                </>
              ) : (
                <>
                  {Label({ children: "Email address" })}
                  <div className="flex gap-2">
                    <input name="email" value={form.email} readOnly className={`${inputClass(false)} text-slate-600`} />
                    <button type="button" onClick={() => { setChangingEmail(true); set("email", ""); }}
                      className="shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 text-sm font-bold text-slate-600 hover:bg-slate-50">
                      <Pencil size={14} /> Change
                    </button>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500">Your login details were sent to this address.</p>
                </>
              )}
            </div>
          </div>
        </Section>

        <Section title="Aadhaar verification">
          {Label({ f: "aadhaarNumber", children: "Aadhaar number" })}
          <div className="flex flex-col sm:flex-row gap-3">
            <input name="aadhaarNumber" inputMode="numeric" value={form.aadhaarNumber} onChange={(e) => changeAadhaar(e.target.value)}
              disabled={digilocker.loading} placeholder="12-digit Aadhaar number" maxLength={12}
              className={`${inputClass(wasMissing("aadhaarNumber") && !form.aadhaarNumber)} font-mono tracking-widest sm:max-w-xs`} />
            {aadhaarOk ? (
              <span className="inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">
                <BadgeCheck size={18} /> Verified through DigiLocker
              </span>
            ) : (
              <button type="button" onClick={() => { setVerifiedAadhaar(form.aadhaarNumber); digilocker.start(form.aadhaarNumber); }} disabled={digilocker.loading || form.aadhaarNumber.length !== 12}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF7400] px-5 py-3 text-sm font-bold text-white hover:bg-[#E56900] disabled:opacity-60">
                {digilocker.loading ? <Loader2 size={18} className="animate-spin" /> : <Fingerprint size={18} />}
                {digilocker.waiting ? "Waiting for DigiLocker…" : "Verify with DigiLocker"}
              </button>
            )}
          </div>
          {digilocker.waiting && (
            <div className="mt-3 rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm text-slate-700 space-y-2">
              <p>Sign in to DigiLocker in the window that opened and allow access to your Aadhaar. This page updates when you&apos;re done.</p>
              <div className="flex flex-wrap gap-3">
                <button type="button" onClick={digilocker.checkNow} className="font-bold text-[#FF7400] hover:underline">I&apos;ve finished in DigiLocker</button>
                {digilocker.authorizationUrl && (
                  <a href={digilocker.authorizationUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-bold text-slate-600 hover:underline">
                    Open DigiLocker again <ExternalLink size={13} />
                  </a>
                )}
                <button type="button" onClick={digilocker.cancel} className="font-bold text-slate-500 hover:underline">Cancel</button>
              </div>
            </div>
          )}
          {digilocker.error && <p className="mt-2 text-sm font-semibold text-red-600">{digilocker.error}</p>}
          <p className="mt-3 text-xs text-slate-500 flex items-start gap-1.5">
            <ShieldCheck size={14} className="mt-0.5 shrink-0" />
            {original.aadhaarNumber
              ? "The Aadhaar in your DigiLocker account must match this number. If the number shown is wrong, correct it before verifying."
              : "Enter your Aadhaar number, then verify it. The Aadhaar in your DigiLocker account must match the number you enter."}
          </p>
        </Section>

        <Section title="Address as per Aadhaar" note={filledFromAadhaar
          ? <span className="inline-flex items-center gap-1.5 text-emerald-700"><Sparkles size={14} /> Filled in from your Aadhaar. Check it and correct anything that&apos;s wrong.</span>
          : "Enter it exactly as printed on your Aadhaar card. Verifying your Aadhaar above fills it in for you."}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {Text({ f: "addressHouse", label: "House / building / flat no.", placeholder: "e.g. 104/99" })}
            {Text({ f: "addressStreet", label: "Street / road", optional: true, placeholder: "e.g. Sarvamaniya South Street" })}
            {Text({ f: "addressLandmark", label: "Landmark", optional: true, placeholder: "e.g. Near the bus stand" })}
            {Text({ f: "addressLocality", label: "Area / locality", optional: true, placeholder: "e.g. Tholuthalangudi" })}
            <div>
              {Label({ f: "addressPincode", children: "Pincode" })}
              <input name="addressPincode" inputMode="numeric" maxLength={6} value={form.addressPincode} required placeholder="6-digit pincode"
                onChange={(e) => set("addressPincode", digits(e.target.value, 6))}
                className={inputClass(wasMissing("addressPincode") && !form.addressPincode)} />
              <div className="mt-1.5"><PincodeHint hint={pincodeHint} /></div>
            </div>
            {Text({ f: "city", label: "Village / town / city", list: "aadhaar-post-offices", placeholder: postOffices.length > 1 ? "Choose or type your town" : undefined })}
            <datalist id="aadhaar-post-offices">
              {postOffices.map((o) => <option key={o} value={o} />)}
            </datalist>
            <div>
              {Label({ f: "districtId", children: "District" })}
              <select name="districtId" value={form.districtId} required className={inputClass(false)}
                onChange={(e) => { clearPincodeHint(); setForm((prev) => (prev ? { ...prev, districtId: e.target.value, talukId: "" } : prev)); }}>
                <option value="">Select</option>
                {districts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            {Select({ f: "talukId", label: "Taluk", options: taluks.map((t) => ({ value: t.id, label: t.name })) })}
            {Text({ f: "state", label: "State" })}
          </div>
        </Section>

        <Section title="Residential address" note="Where you live now.">
          <label className="flex items-center gap-3 rounded-xl border border-slate-300 px-4 py-3 cursor-pointer select-none hover:bg-slate-50">
            <input type="checkbox" checked={sameAsAadhaar} onChange={(e) => setSameAsAadhaar(e.target.checked)} className="h-5 w-5 accent-[#FF7400]" />
            <span className="text-sm font-bold text-slate-700">Same as Aadhaar address</span>
          </label>
          {!sameAsAadhaar && (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {Text({ f: "resHouse", label: "House / building / flat no." })}
              {Text({ f: "resStreet", label: "Street / road", optional: true })}
              <div className="sm:col-span-2">{Text({ f: "resLocality", label: "Area / locality", optional: true })}</div>
              <div>
                {Label({ f: "resPincode", children: "Pincode" })}
                <input name="resPincode" inputMode="numeric" maxLength={6} value={form.resPincode} required placeholder="6-digit pincode"
                  onChange={(e) => set("resPincode", digits(e.target.value, 6))} className={inputClass(false)} />
                <div className="mt-1.5"><PincodeHint hint={resPincodeHint} /></div>
              </div>
              {Text({ f: "resCity", label: "Village / town / city", list: "residential-post-offices", placeholder: resPostOffices.length > 1 ? "Choose or type your town" : undefined })}
              <datalist id="residential-post-offices">
                {resPostOffices.map((o) => <option key={o} value={o} />)}
              </datalist>
            </div>
          )}
        </Section>

        <Section title="School / college">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              {Label({ children: "Studying in" })}
              <select name="institutionType" value={form.institutionType} className={inputClass(false)}
                onChange={(e) => setForm((prev) => (prev ? { ...prev, institutionType: e.target.value, grade: "" } : prev))}>
                <option value="SCHOOL">School</option>
                <option value="COLLEGE">College</option>
                <option value="DIPLOMA">Diploma</option>
              </select>
            </div>
            {Text({ f: "schoolName", label: form.institutionType === "SCHOOL" ? "School name" : "College / institution name" })}
            {Select({
              f: "grade",
              label: form.institutionType === "SCHOOL" ? "Standard" : "Year",
              options: (form.institutionType === "SCHOOL" ? STANDARDS : YEARS).concat(
                // Keep an imported value that isn't in the list, so it still shows
                form.grade && !(form.institutionType === "SCHOOL" ? STANDARDS : YEARS).includes(form.grade) ? [form.grade] : [],
              ).map((g) => ({ value: g, label: g })),
            })}
            {form.institutionType !== "SCHOOL" && Text({ f: "degreeDepartment", label: "Degree / department", optional: true })}
          </div>
        </Section>

        <Section title="Height and weight">
          <div className="grid grid-cols-2 gap-4 sm:max-w-md">
            {Text({ f: "height", label: "Height (cm)", inputMode: "decimal" })}
            {Text({ f: "weight", label: "Weight (kg)", inputMode: "decimal" })}
          </div>
        </Section>

        <div className="border-t border-slate-200 pt-8 space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-600">
              <AlertCircle size={16} className="mt-0.5 shrink-0" /> {error.text}
            </div>
          )}
          <button type="submit" disabled={saving}
            className="w-full py-4 bg-[#FF7400] hover:bg-[#E56900] text-white rounded-xl font-bold text-lg flex items-center justify-center gap-2 disabled:opacity-70">
            {saving ? <><Loader2 size={20} className="animate-spin" /> Saving…</> : "Save and continue to payment"}
          </button>
        </div>
      </form>
    </OnboardingShell>
  );
}
