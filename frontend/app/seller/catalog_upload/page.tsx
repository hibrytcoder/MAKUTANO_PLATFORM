
"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { useTheme } from "@teispace/next-themes";
import {MarketplaceHeader} from "@/components/layout/MarketplaceHeader";
import { UploadCloudIcon } from "lucide-react";
import { apiRequest } from "@/src/lib/api";

const inputClass =
  "w-full rounded border border-gray-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-1 focus:ring-blue-600 dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-50 dark:placeholder:text-gray-400";

const labelClass =
  "text-xs font-semibold text-slate-800 dark:text-slate-200";

const sectionClass =
  "flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]";

const sectionTitleClass =
  "border-b border-slate-200 pb-3 text-base font-semibold text-slate-950 dark:border-slate-800 dark:text-slate-50";

function MaterialIcon({ children }: { children: string }) {
  return (
    <span className="material-symbols-outlined align-middle">
      {children}
    </span>
  );
}

export default function CatalogUploadPage() {
  const { theme, setTheme } = useTheme();

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [subcategory, setSubcategory] = useState("");
  const [brand, setBrand] = useState("");
  const [sku, setSku] = useState("");
  const [description, setDescription] = useState("");

  const [price, setPrice] = useState("");
  const [unit, setUnit] = useState("");
  const [stock, setStock] = useState("");
  const [bulkPrice, setBulkPrice] = useState("");
  const [moq, setMoq] = useState("");
  const [leadTime, setLeadTime] = useState("");
  const [region, setRegion] = useState("");
  const [freight, setFreight] = useState("");
  const [fleetBooking, setFleetBooking] = useState(true);
  const [yardPickup, setYardPickup] = useState(true);
  const [escrow, setEscrow] = useState(true);
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [selectedImageFiles, setSelectedImageFiles] = useState<File[]>([]);
  const [isPublishing, setIsPublishing] = useState(false);
  const [status, setStatus] = useState("");
  const [savedDraft, setSavedDraft] = useState(false);
  const [draftData, setDraftData] = useState<Record<string, unknown> | null>(
    null
  );

  const [imageError, setImageError] = useState("");

  const previewTitle =
    title || "Your product title will appear here";

  const previewPrice = `TZS ${price || "18,500"} / ${unit || "bag"}`;

  const previewBulk = `TZS ${bulkPrice || "17,200"} for ${
    moq || "100+ bags"
  }`;

  const previewMeta = `${region || "Dar es Salaam"} â€¢ ${
    freight || "Heavy Freight Ready"
  }`;

  function handleImages(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []);
    const remainingSlots = 6 - selectedImageFiles.length;

    if (files.length > remainingSlots) {
      setImageError("You can upload a maximum of 6 images.");
      event.target.value = "";
      return;
    }

    const validFiles = files.filter(
      (file) =>
        ["image/jpeg", "image/png", "image/webp"].includes(file.type) &&
        file.size <= 5 * 1024 * 1024
    );

    if (validFiles.length !== files.length) {
      setImageError("Images must be JPG, PNG or WebP and no larger than 5MB.");
    } else {
      setImageError("");
    }

    const previews = validFiles.map((file) => URL.createObjectURL(file));

    setSelectedImages((previous) => [...previous, ...previews]);
    setSelectedImageFiles((previous) => [...previous, ...validFiles]);

    event.target.value = "";
  }

  function removeImage(index: number) {
    const preview = selectedImages[index];

    if (preview) URL.revokeObjectURL(preview);

    setSelectedImages((previous) =>
      previous.filter((_, imageIndex) => imageIndex !== index)
    );

    setSelectedImageFiles((previous) =>
      previous.filter((_, imageIndex) => imageIndex !== index)
    );
  }

  function getFormData() {
    return {
      title,
      category,
      subcategory,
      brand,
      sku,
      description,
      price,
      unit,
      stock,
      bulkPrice,
      moq,
      leadTime,
      region,
      freight,
      fleetBooking,
      yardPickup,
      escrow,
    };
  }

  function saveDraft() {
    setDraftData(getFormData());
    setSavedDraft(true);
    setStatus("Draft saved successfully on this page.");
  }

  async function publishProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isPublishing) return;

    const toNumber = (value: string) =>
      Number(value.replace(/[^\d]/g, ""));

    const retailPrice = toNumber(price);
    const b2bPrice = toNumber(bulkPrice);
    const stockCount = stock.trim() ? toNumber(stock) : 0;
    const minimumOrder = moq.trim() ? toNumber(moq) : 0;

    if (
      !Number.isSafeInteger(retailPrice) ||
      retailPrice <= 0 ||
      !Number.isSafeInteger(b2bPrice) ||
      b2bPrice <= 0
    ) {
      setStatus("Enter valid retail and bulk prices in TZS.");
      return;
    }

    if (
      !Number.isSafeInteger(stockCount) ||
      stockCount < 0 ||
      !Number.isSafeInteger(minimumOrder) ||
      minimumOrder < 0
    ) {
      setStatus("Enter valid stock and minimum order quantities.");
      return;
    }

    setIsPublishing(true);
    setStatus("");

    try {
      const response = await apiRequest<{
        success: boolean;
        data?: { id?: string };
        message?: string;
      }>("/products", {
        method: "POST",
        body: {
          sku: sku.trim(),
          name: title.trim(),
          description: description.trim() || null,
          category,
          subcategory,
          unit,
          retail_price_tzs: retailPrice,
          b2b_price_tzs: b2bPrice,
          b2b_moq: minimumOrder,
          stock_count: stockCount,
          depot_location: region,
        },
      });

      const productId = response.data?.id;

      if (!response.success || !productId) {
        throw new Error(response.message || "Product creation failed.");
      }

      const failedImages: string[] = [];

      for (let index = 0; index < selectedImageFiles.length; index++) {
        const formData = new FormData();
        formData.append("product_id", productId);
        formData.append("image", selectedImageFiles[index]);
        formData.append("is_primary", index === 0 ? "true" : "false");
        formData.append("sort_order", String(index));

        try {
          const imageResponse = await apiRequest<{
            success: boolean;
            message?: string;
          }>("/product-images/upload", {
            method: "POST",
            body: formData,
          });

          if (!imageResponse.success) {
            failedImages.push(selectedImageFiles[index].name);
          }
        } catch (error: unknown) {
          const reason =
            error instanceof Error ? error.message : "Unknown upload error";

          failedImages.push(
            `${selectedImageFiles[index].name}: ${reason}`
          );
        }
      }

      if (failedImages.length > 0) {
        setStatus(
          `Product created, but image uploads failed: ${failedImages.join(" | ")}`
        );
      } else {
        setStatus(
          "Product published successfully! It has been saved to the marketplace."
        );
      }

      setSavedDraft(false);
    } catch (error: unknown) {
      setStatus(
        error instanceof Error
          ? error.message
          : "Could not publish the product. Please try again."
      );
    } finally {
      setIsPublishing(false);
    }
  }

  const isDark = theme === "dark";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 antialiased
    bg-gradient-to-br from-ambient-yellow/20
     via-ambient-blue/15 to-ambient-pink/20 
      dark:bg-[#0B1120] dark:text-slate-50">


      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-20 w-96 h-96 scale-150 
        rounded-full bg-gradient-to-br from-ambient-yellow/45 via-ambient-pink/25 to-transparent blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 right-0 w-96 h-96 scale-150 rounded-full bg-gradient-to-bl from-ambient-blue/45 via-ambient-pink/30 to-transparent blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/3 w-96 h-96 scale-150 rounded-full bg-gradient-to-tr from-ambient-pink/30 via-ambient-blue/30 to-ambient-yellow/25 blur-3xl"
      />


      <MarketplaceHeader />

      <main>
        {/* Theme switch and seller workspace */}
        <section className="border-b border-slate-200 bg-white px-4 py-6 dark:border-slate-800 dark:bg-[#111827] lg:px-8">
          <div className="mx-auto flex max-w-7xl flex-col justify-center gap-5 md:flex-row md:items-center">
            {/* <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full bg-yellow-400 px-3 py-2 text-xs font-semibold text-black">
                  <MaterialIcon>storefront</MaterialIcon>
                  Business Seller Portal
                </span>

                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Kariakoo Hardware &amp; Builders Depot Ltd â€¢ Dar es Salaam
                </span>
              </div>

              <h1 className="text-2xl font-bold text-slate-950 dark:text-slate-50">
                Upload &amp; Publish Products to the Marketplace
              </h1>

              <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-400">
                List retail and bulk B2B products with transparent TZS
                pricing, wholesale tiers, and freight readiness so buyers
                and contractors can discover and order immediately.
              </p>
            </div> */}

            <div className="flex flex-wrap items-center gap-2">
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-[#0F172A]">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Active Listings
                </p>
                <p className="font-bold text-slate-950 dark:text-slate-50">
                  12 Products
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-[#0F172A]">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Pending Buyer RFQs
                </p>
                <p className="font-bold text-blue-600 dark:text-blue-400">
                  5 New Quotes
                </p>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto w-full max-w-7xl px-4 py-6 lg:px-8">
          <div className="flex flex-col items-start gap-6 lg:flex-row">
            {/* LEFT COLUMN */}
            <form
              onSubmit={publishProduct}
              className="flex w-full flex-1 flex-col gap-6"
            >
              {/* SECTION 1 */}
              <section className={sectionClass}>
                <div className="flex items-center justify-between">
                  <h2 className={sectionTitleClass}>
                    1. Product Details &amp; Category
                  </h2>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Required
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  <label className={labelClass}>Product Title</label>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Twiga Plus 42.5N Portland Cement â€” 50kg Bag"
                    className={inputClass}
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-2">
                    <label className={labelClass}>
                      Marketplace Category
                    </label>
                    <select
                      required
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Select marketplace category...</option>
                      <option value="construction_materials">Construction Materials</option>
                      <option value="building_materials">Building Materials</option>

                    </select>
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className={labelClass}>Sub-Category</label>
                    <select
                      required
                      value={subcategory}
                      onChange={(e) => setSubcategory(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Select sub-category...</option>
                      <option value="Cement & Concrete">
                        Cement &amp; Concrete (42.5N / 32.5R)
                      </option>
                      <option value="Steel Rebar & Beams">
                        Steel Rebar, Mesh &amp; Structural Beams
                      </option>
                      <option value="Electrical & Plumbing">
                        Electrical Cables, Conduits &amp; PVC Pipes
                      </option>
                      <option value="Paints & Tiles">
                        Paints, Ceramic Tiles &amp; Adhesives
                      </option>
                      <option value="Roofing & Timber">
                        Roofing Sheets &amp; Structural Timber
                      </option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-2">
                    <label className={labelClass}>
                      Brand / Manufacturer
                    </label>
                    <input
                      value={brand}
                      onChange={(e) => setBrand(e.target.value)}
                      placeholder="e.g. Twiga Cement, Kamal Steel"
                      className={inputClass}
                    />
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className={labelClass}>SKU / Grade Code</label>
                    <input
                      required
                      value={sku}
                      onChange={(e) => setSku(e.target.value)}
                      placeholder="e.g. TWG-425N-50KG"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <label className={labelClass}>
                    Technical Specifications &amp; Description
                  </label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe grade, dimensions, compliance standards (TBS), and packaging..."
                    className={inputClass}
                  />
                </div>
              </section>

              {/* SECTION 2 */}
              <section className={sectionClass}>
                <div className="flex items-center justify-between">
                  <h2 className={sectionTitleClass}>
                    2. Retail &amp; Bulk B2B Pricing
                  </h2>
                  <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                    Supports Retail + BOQ
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="flex flex-col gap-2">
                    <label className={labelClass}>Retail Price (TZS)</label>
                    <input
                      required
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder="e.g. 18,500"
                      className={inputClass}
                    />
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className={labelClass}>Selling Unit</label>
                    <select
                      required
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Select unit...</option>
                      <option value="bag">bag</option>
                      <option value="bar">bar</option>
                      <option value="ton">ton</option>
                      <option value="box">box</option>
                      <option value="coil">coil</option>
                      <option value="piece">piece</option>
                    </select>
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className={labelClass}>Available Stock</label>
                    <input
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                      placeholder="e.g. 2,400 bags"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="flex flex-col gap-2">
                    <label className={labelClass}>
                      Bulk Tier Price (TZS)
                    </label>
                    <input
                      required
                      value={bulkPrice}
                      onChange={(e) => setBulkPrice(e.target.value)}
                      placeholder="e.g. 17,200"
                      className={inputClass}
                    />
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className={labelClass}>Bulk Minimum Qty</label>
                    <input
                      value={moq}
                      onChange={(e) => setMoq(e.target.value)}
                      placeholder="e.g. 100+ bags"
                      className={inputClass}
                    />
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className={labelClass}>
                      Dispatch Lead Time
                    </label>
                    <select
                      value={leadTime}
                      onChange={(e) => setLeadTime(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Select lead time...</option>
                      <option>Same-Day Dispatch</option>
                      <option>Within 24 Hours</option>
                      <option>2â€“3 Business Days</option>
                    </select>
                  </div>
                </div>
              </section>

              {/* SECTION 3 */}
              <section className={sectionClass}>
                <div className="flex items-center justify-between">
                  <h2 className={sectionTitleClass}>
                    3. Product Photos &amp; Spec Sheet
                  </h2>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Up to 6 images
                  </span>
                </div>

                <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 p-8 text-center transition-colors hover:border-yellow-200
                 dark:border-slate-700 dark:bg-[#0F172A] dark:hover:border-yellow-200">
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    multiple
                    className="sr-only"
                    onChange={handleImages}
                  />

                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400">
                    <UploadCloudIcon/>
                  </span>

                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Click to upload or drag &amp; drop product photos
                  </span>

                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    PNG or JPG up to 5MB each â€¢ Clear yard or warehouse
                    shots get 2Ã— more buyer RFQs
                  </span>
                </label>

                {imageError && (
                  <p className="text-sm text-red-600">{imageError}</p>
                )}

                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {selectedImages.map((src, index) => (
                    <div
                      key={src}
                      className="group relative h-20 overflow-hidden rounded border border-blue-500"
                    >
                      <img
                        src={src}
                        alt={`Selected product ${index + 1}`}
                        className="h-full w-full object-cover"
                      />
                      {index === 0 && (
                        <span className="absolute bottom-1 left-1 rounded bg-black/75 px-2 py-1 text-[10px] text-white">
                          Cover
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => removeImage(index)}
                        className="absolute right-1 top-1 rounded bg-black/75 px-2 py-1 text-xs text-white"
                        aria-label="Remove image"
                      >
                        Ã—
                      </button>
                    </div>
                  ))}

                  {selectedImages.length < 6 && (
                    <label className="flex h-20 cursor-pointer flex-col items-center justify-center gap-1 rounded border border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-[#0F172A] dark:text-slate-400">
                      <MaterialIcon>add_photo_alternate</MaterialIcon>
                      <span className="text-xs">Add Photo</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        onChange={handleImages}
                      />
                    </label>
                  )}
                </div>
              </section>

              {/* SECTION 4 */}
              <section className={sectionClass}>
                <div className="border-b border-slate-200 pb-3 dark:border-slate-800">
                  <h2 className="text-base font-semibold text-slate-950 dark:text-slate-50">
                    4. Warehouse Location &amp; Freight Readiness
                  </h2>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-2">
                    <label className={labelClass}>
                      Dispatch Warehouse Region
                    </label>
                    <select
                      required
                      value={region}
                      onChange={(e) => setRegion(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Select warehouse region...</option>
                      <option>Dar es Salaam</option>
                      <option>Arusha</option>
                      <option>Mwanza</option>
                      <option>Dodoma</option>
                      <option>Mbeya</option>
                    </select>
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className={labelClass}>
                      Freight Readiness Badge
                    </label>
                    <select
                      value={freight}
                      onChange={(e) => setFreight(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Select freight readiness...</option>
                      <option>Heavy Freight Ready</option>
                      <option>Same-Day Van Dispatch</option>
                      <option>Flatbed Freight Ready</option>
                      <option>Tipper Ready</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 pt-2">
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={fleetBooking}
                      onChange={(e) => setFleetBooking(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                    />
                    Allow makutano Fleet Booking
                  </label>

                  <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={yardPickup}
                      onChange={(e) => setYardPickup(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                    />
                    Buyer Yard Pickup Allowed
                  </label>

                  <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={escrow}
                      onChange={(e) => setEscrow(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                    />
                    Escrow &amp; POD Protected
                  </label>
                  
                </div>

                <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={saveDraft}
                    className="rounded border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Save as Draft
                  </button>

                  <button
                    type="submit"
                    disabled={isPublishing}
                    className="inline-flex items-center gap-2 rounded bg-blue-600 px-7 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <MaterialIcon>publish</MaterialIcon>
                    {isPublishing ? "Publishing..." : "Publish Product to Marketplace"}
                  </button>
                </div>

                {status && (
                  <p
                    className={`rounded-lg p-4 text-sm ${
                      savedDraft
                        ? "border border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200"
                        : "border border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-200"
                    }`}
                  >
                    {status}
                  </p>
                )}
              </section>
            </form>

            {/* RIGHT COLUMN */}
            <aside className="flex w-full shrink-0 flex-col gap-4 lg:w-[340px]">
              {/* BUYER PREVIEW */}
              <div className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
                  <h2 className="text-base font-semibold text-slate-950 dark:text-slate-50">
                    Buyer Card Preview
                  </h2>

                  <span className="rounded-full bg-blue-100 px-3 py-2 text-xs text-blue-700 dark:border dark:border-blue-800 dark:bg-blue-950/80 dark:text-blue-300">
                    Preview
                  </span>
                </div>

                <article className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0F172A]">
                  <div className="relative h-40 overflow-hidden rounded bg-slate-100 dark:bg-slate-900">
                    {selectedImages[0] ? (
                      <img
                        src={selectedImages[0]}
                        alt="Preview of uploaded product"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-400">
                        <MaterialIcon>image</MaterialIcon>
                        <span className="text-xs">Product image preview</span>
                      </div>
                    )}

                    <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-yellow-400 px-3 py-2 text-xs font-semibold text-black shadow-sm">
                      <MaterialIcon>verified</MaterialIcon>
                      Verified Supplier
                    </span>
                  </div>

                  <h3 className="text-base font-semibold text-slate-950 dark:text-slate-50">
                    {previewTitle}
                  </h3>

                  <div className="flex flex-col gap-2">
                    <p className="font-bold tabular-nums text-slate-950 dark:text-slate-50">
                      {previewPrice}
                    </p>

                    <span className="self-start rounded-full border border-yellow-400 bg-yellow-50 px-3 py-2 text-xs text-yellow-800 dark:border-yellow-500/60 dark:bg-amber-950/60 dark:text-yellow-400">
                      {previewBulk}
                    </span>
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {previewMeta}
                  </p>

                  <div className="grid grid-cols-2 gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                    <button
                      type="button"
                      className="rounded border border-yellow-400 bg-white px-2 py-3 text-xs font-semibold text-slate-900 dark:bg-[#111827] dark:text-yellow-400"
                    >
                      Add to RFQ
                    </button>

                    <button
                      type="button"
                      className="rounded border border-slate-300 bg-white px-2 py-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-[#111827] dark:text-slate-200"
                    >
                      Order / Specs
                    </button>
                  </div>
                </article>
              </div>

              {/* VISIBILITY CHECKLIST */}
              <div className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
                <h3 className="text-sm font-semibold text-slate-950 dark:text-slate-50">
                  Visibility Checklist
                </h3>

                <p className="text-xs leading-6 text-slate-600 dark:text-slate-400">
                  1. Include grade &amp; pack size in the title.
                  <br />
                  2. Add a bulk tier to unlock contractor BOQ orders.
                  <br />
                  3. Enable makutano Fleet Booking for wider reach.
                </p>
              </div>

              {/* SPONSORED PROMOTION */}
              <div className="relative flex flex-col justify-between gap-5 overflow-hidden rounded-xl border border-slate-800 bg-black p-5 text-white shadow-sm dark:border-blue-800/70 dark:bg-blue-950">

                <div className="absolute inset-0 bg-gradient-to-b from-slate-950/90 via-slate-900/85 to-slate-950/95 dark:from-blue-900/90 dark:via-blue-800/85 dark:to-blue-950/95" />

                <div className="relative z-10 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-yellow-400">
                      Sponsored Seller Growth
                    </span>

                    <span className="rounded-full bg-blue-600 px-3 py-2 text-xs font-semibold text-white">
                      2Ã— More RFQs
                    </span>
                  </div>

                  <h3 className="text-lg font-bold">
                    Promote Your Yard to Verified Contractors
                  </h3>
                </div>

                <div className="relative z-10 flex flex-col gap-3">
                  <div className="flex flex-col gap-2 rounded-lg border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
                    <span className="self-start rounded-full bg-yellow-400 px-3 py-1 text-xs font-semibold text-black">
                      Featured Listing
                    </span>

                    <p className="text-sm font-semibold">
                      Priority Placement in Bulk BOQ Searches
                    </p>

                    <p className="text-xs text-slate-200">
                      Appear at the top of Dar es Salaam, Arusha &amp; Dodoma
                      contractor material searches.
                    </p>
                  </div>

                  <div className="flex flex-col gap-2 rounded-lg border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
                    <span className="self-start rounded-full bg-blue-600 px-3 py-1 text-xs font-semibold text-white">
                      Fleet Dispatch
                    </span>

                    <p className="text-sm font-semibold">
                      Instant 20â€“40T Flatbed &amp; Tipper Matching
                    </p>

                    <p className="text-xs text-slate-200">
                      Pair your yard stock with LATRA-verified trucks for
                      same-day site delivery &amp; POD.
                    </p>
                  </div>
                </div>

                <div className="relative z-10 flex flex-col gap-2 border-t border-white/15 pt-3">
                  <a
                    href="/transport-services"
                    className="w-full rounded bg-blue-600 px-4 py-3 text-center text-xs font-semibold text-white transition-colors hover:bg-blue-700"
                  >
                    Explore Freight &amp; Boost Options
                  </a>

                  <p className="text-center text-xs text-slate-300">
                    Escrow &amp; Proof of Delivery (POD) protected payouts.
                  </p>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </main>
    </div>
  );
}


