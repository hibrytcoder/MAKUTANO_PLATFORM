"use client";

import { useState } from "react";
import { Megaphone, Plus, CalendarDays } from "lucide-react";

interface Campaign {
  id: number;
  name: string;
  advertiser: string;
  placement: string;
  budget: string;
  status: "Active" | "Scheduled" | "Paused";
}

const initialCampaigns: Campaign[] = [
  {
    id: 1,
    name: "Premium Cement Promotion",
    advertiser: "Dar Building Depot",
    placement: "Homepage banner",
    budget: "TZS 850,000",
    status: "Active",
  },
  {
    id: 2,
    name: "Transport Services Campaign",
    advertiser: "East Africa Logistics",
    placement: "Transport listings",
    budget: "TZS 450,000",
    status: "Scheduled",
  },
  {
    id: 3,
    name: "Building Materials Sale",
    advertiser: "Mikocheni Suppliers",
    placement: "Category promotion",
    budget: "TZS 620,000",
    status: "Paused",
  },
];

export default function AdManagement() {
  const [campaigns, setCampaigns] = useState(initialCampaigns);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [advertiser, setAdvertiser] = useState("");
  const [placement, setPlacement] = useState("Homepage banner");
  const [budget, setBudget] = useState("");

  const createCampaign = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!name.trim() || !advertiser.trim() || !budget.trim()) return;

    setCampaigns((current) => [
      {
        id: Date.now(),
        name: name.trim(),
        advertiser: advertiser.trim(),
        placement,
        budget: `TZS ${Number(budget).toLocaleString("en-US")}`,
        status: "Scheduled",
      },
      ...current,
    ]);

    setName("");
    setAdvertiser("");
    setBudget("");
    setPlacement("Homepage banner");
    setShowForm(false);
  };

  const updateStatus = (id: number, status: Campaign["status"]) => {
    setCampaigns((current) =>
      current.map((campaign) =>
        campaign.id === id ? { ...campaign, status } : campaign
      )
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-gray-900 dark:text-white">
            Advertisement Campaigns
          </h3>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Manage promotional campaigns across the marketplace.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((value) => !value)}
          className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-700"
        >
          <Plus size={17} />
          Create campaign
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={createCampaign}
          className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"
        >
          <h4 className="font-bold text-gray-900 dark:text-white">
            New advertising campaign
          </h4>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-2 text-xs font-semibold text-gray-600 dark:text-gray-300">
              Campaign name
              <input
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Enter campaign name"
                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-900 outline-none focus:border-blue-500 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              />
            </label>

            <label className="space-y-2 text-xs font-semibold text-gray-600 dark:text-gray-300">
              Advertiser
              <input
                required
                value={advertiser}
                onChange={(event) => setAdvertiser(event.target.value)}
                placeholder="Business name"
                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-900 outline-none focus:border-blue-500 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              />
            </label>

            <label className="space-y-2 text-xs font-semibold text-gray-600 dark:text-gray-300">
              Placement
              <select
                value={placement}
                onChange={(event) => setPlacement(event.target.value)}
                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-900 outline-none focus:border-blue-500 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              >
                <option>Homepage banner</option>
                <option>Transport listings</option>
                <option>Category promotion</option>
                <option>Search results</option>
              </select>
            </label>

            <label className="space-y-2 text-xs font-semibold text-gray-600 dark:text-gray-300">
              Budget (TZS)
              <input
                required
                min="1"
                type="number"
                value={budget}
                onChange={(event) => setBudget(event.target.value)}
                placeholder="Enter campaign budget"
                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-900 outline-none focus:border-blue-500 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-600 dark:border-gray-700 dark:text-gray-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
            >
              Save campaign
            </button>
          </div>
        </form>
      )}

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="border-b border-gray-100 p-5 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <Megaphone size={18} className="text-blue-600" />
            <h4 className="font-bold text-gray-900 dark:text-white">
              Campaign directory
            </h4>
          </div>
        </div>

        <div className="divide-y divide-gray-100 dark:divide-gray-800">
          {campaigns.map((campaign) => (
            <div
              key={campaign.id}
              className="flex flex-wrap items-center justify-between gap-4 p-5"
            >
              <div className="min-w-0">
                <p className="font-semibold text-gray-900 dark:text-white">
                  {campaign.name}
                </p>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  {campaign.advertiser} · {campaign.placement}
                </p>
                <p className="mt-2 text-xs font-bold text-gray-700 dark:text-gray-300">
                  {campaign.budget}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <span className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                  campaign.status === "Active"
                    ? "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400"
                    : campaign.status === "Scheduled"
                      ? "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400"
                      : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400"
                }`}>
                  {campaign.status}
                </span>

                <select
                  aria-label={`Change status for ${campaign.name}`}
                  value={campaign.status}
                  onChange={(event) =>
                    updateStatus(campaign.id, event.target.value as Campaign["status"])
                  }
                  className="max-w-28 rounded-lg border border-gray-200 bg-white px-2 py-2 text-xs text-gray-600 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-300"
                >
                  <option value="Active">Active</option>
                  <option value="Scheduled">Scheduled</option>
                  <option value="Paused">Paused</option>
                </select>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4 dark:border-blue-500/20 dark:bg-blue-500/5">
        <CalendarDays size={18} className="mt-0.5 text-blue-600" />
        <p className="text-xs leading-relaxed text-blue-800 dark:text-blue-300">
          Campaign changes in this version are held in local component state.
          Backend persistence, payment processing, scheduling, and actual ad delivery
          still need API integration.
        </p>
      </div>
    </div>
  );
}
