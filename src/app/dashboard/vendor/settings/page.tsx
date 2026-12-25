"use client";

import MediaLinkField from "@/components/media/MediaLinkField";
import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Header } from "@/components/layout/header";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import StaggerEntrance from "@/components/animations/StaggerEntrance";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import {
  Store,
  ChevronLeft,
  Loader2,
  Save,
  MapPin,
  Phone,
  Globe,
  Clock,
  Image as ImageIcon,
} from "lucide-react";

export default function VendorSettingsPage() {
  const { user, role, loading: authLoading } = useAuth();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profileLoadError, setProfileLoadError] = useState<string | null>(null);

  // Form Fields
  const [businessName, setBusinessName] = useState("");
  const [description, setDescription] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [website, setWebsite] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [coverImageUrl, setCoverImageUrl] = useState("");

  useEffect(() => {
    if (!authLoading && (!user || (role !== "vendor" && role !== "admin" && role !== "sub_admin"))) {
      router.push("/auth?type=vendor");
    }
  }, [user, role, authLoading, router]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    const fetchProfile = async () => {
      setLoading(true);
      setProfileLoadError(null);
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) throw new Error("Your session has expired. Sign in again.");

        const response = await fetch("/api/vendor/create-profile", {
          headers: { Authorization: `Bearer ${session.access_token}` },
          cache: "no-store",
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result?.data) {
          throw new Error(result?.error || "Could not load your business profile.");
        }

        if (cancelled) return;
        const profile = result.data as any;
        setBusinessName(profile.business_name || "");
        setDescription(profile.description || "");
        setPhone(profile.phone || "");
        setWhatsappNumber(profile.whatsapp_number || "");
        setWebsite(profile.website || "");
        setAddress(profile.address || "");
        setCity(profile.city || "");
        setStateName(profile.state || "");
        setLogoUrl(profile.logo_url || "");
        setCoverImageUrl(profile.cover_image_url || "");
      } catch (error) {
        if (!cancelled) {
          const message = error instanceof Error ? error.message : "Could not load your business profile.";
          setProfileLoadError(message);
          toast.error(message);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void fetchProfile();
    return () => { cancelled = true; };
  }, [user, supabase]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!businessName.trim()) return toast.error("Business name is required");

    setSaving(true);
    try {
      const updateData = {
        business_name: businessName.trim(),
        description: description.trim(),
        phone: phone.trim(),
        whatsapp_number: whatsappNumber.trim(),
        website: website.trim(),
        address: address.trim(),
        city: city.trim(),
        state: stateName.trim(),
        logo_url: logoUrl.trim() || null,
        cover_image_url: coverImageUrl.trim() || null,
      };

      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("Your session has expired. Sign in again.");

      const response = await fetch("/api/vendor/create-profile", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(updateData),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.error || "Failed to update profile");
      }

      toast.success("Profile updated successfully!");
    } catch (err: any) {
      toast.error(err.message || "Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || loading) {
    return (
      <>
        <Header />
        <div className="pt-20 min-h-screen flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-brand-gold" />
        </div>
      </>
    );
  }

  if (profileLoadError) {
    return (
      <>
        <Header />
        <main className="pt-24 min-h-screen bg-surface-secondary px-4 pb-16">
          <div className="mx-auto max-w-xl rounded-2xl border border-red-200 bg-white p-6 shadow-sm">
            <h1 className="text-lg font-bold text-brand-navy">Your profile could not be loaded</h1>
            <p role="alert" className="mt-2 text-sm text-red-700">{profileLoadError}</p>
            <p className="mt-2 text-sm text-gray-500">No profile changes have been saved. Return to your dashboard and try again.</p>
            <Link href="/dashboard/vendor" className="mt-5 inline-flex text-sm font-semibold text-brand-navy underline">Back to dashboard</Link>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <Header />
      <main className="pt-20 min-h-screen bg-surface-secondary pb-16">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-8">
          <StaggerEntrance>
            <div className="flex items-center gap-3 mb-8">
              <Link href="/dashboard/vendor" className="text-gray-400 hover:text-brand-navy">
                <ChevronLeft className="h-5 w-5" />
              </Link>
              <div>
                <h1 className="text-2xl font-bold text-brand-navy font-display">
                  Business Profile Settings
                </h1>
                <p className="text-sm text-gray-500">
                  Update your public business info, contact numbers, and store branding
                </p>
              </div>
            </div>

            <form onSubmit={handleSave} className="space-y-6">
              <div className="glass rounded-3xl p-6 sm:p-8 space-y-5">
                <h2 className="text-lg font-bold text-brand-navy font-display border-b border-gray-100 pb-3">
                  General Information
                </h2>

                <div>
                  <label className="block text-sm font-semibold text-brand-navy mb-1">
                    Business Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    className="w-full px-4 py-3 rounded-2xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-brand-gold bg-white"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-brand-navy mb-1">
                    Business Description
                  </label>
                  <textarea
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-4 py-3 rounded-2xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-brand-gold bg-white"
                  />
                </div>
              </div>

              {/* Branding */}
              <div className="glass rounded-3xl p-6 sm:p-8 space-y-5">
                <h2 className="text-lg font-bold text-brand-navy font-display border-b border-gray-100 pb-3">
                  Logo & Branding
                </h2>

                <div>
                  <p className="block text-sm font-semibold text-brand-navy mb-2">Logo</p>
                  <MediaLinkField kind="image" single bucket="vendor-logos" urls={logoUrl ? [logoUrl] : []} onChange={(u) => setLogoUrl(u[0] ?? "")} max={1} />
                </div>

                <div>
                  <p className="block text-sm font-semibold text-brand-navy mb-2">Cover banner</p>
                  <MediaLinkField kind="image" single bucket="vendor-cover" urls={coverImageUrl ? [coverImageUrl] : []} onChange={(u) => setCoverImageUrl(u[0] ?? "")} max={1} />
                </div>
              </div>

              {/* Contact */}
              <div className="glass rounded-3xl p-6 sm:p-8 space-y-5">
                <h2 className="text-lg font-bold text-brand-navy font-display border-b border-gray-100 pb-3">
                  Contact & Location
                </h2>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-brand-navy mb-1">
                      Phone Number
                    </label>
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full px-4 py-3 rounded-2xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-brand-gold bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-brand-navy mb-1">
                      WhatsApp Number
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 2348012345678"
                      value={whatsappNumber}
                      onChange={(e) => setWhatsappNumber(e.target.value)}
                      className="w-full px-4 py-3 rounded-2xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-brand-gold bg-white"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-brand-navy mb-1">
                      City
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Lagos"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-4 py-3 rounded-2xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-brand-gold bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-brand-navy mb-1">
                      State
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Lagos"
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      className="w-full px-4 py-3 rounded-2xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-brand-gold bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-brand-navy mb-1">
                    Website URL
                  </label>
                  <input
                    type="url"
                    placeholder="https://..."
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    className="w-full px-4 py-3 rounded-2xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-brand-gold bg-white"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <Link href="/dashboard/vendor">
                  <Button type="button" variant="ghost">
                    Cancel
                  </Button>
                </Link>
                <Button type="submit" variant="gold" size="lg" loading={saving}>
                  <Save className="h-5 w-5" /> Save Changes
                </Button>
              </div>
            </form>
          </StaggerEntrance>
        </div>
      </main>
    </>
  );
}
