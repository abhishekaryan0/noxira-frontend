import React from "react";
import { Radio } from "lucide-react";
import {
  WhatsAppIcon,
  MessengerIcon,
  InstagramIcon,
  TelegramIcon,
} from "@/components/shared/ChannelIcons";
import { SocialChannelType } from "@/types";

export interface ChannelPlatformConfig {
  slug: SocialChannelType;
  title: string;
  shortTitle: string;
  description: string;
  brandColor: string;
  badgeColor: string;
  icon: React.ComponentType<{ className?: string }>;
  placeholderName: string;
  placeholderId: string;
  placeholderUsername: string;
  labelId: string;
  docsHint: string;
}

export const CHANNEL_PLATFORM_CONFIGS: Record<SocialChannelType, ChannelPlatformConfig> = {
  whatsapp: {
    slug: "whatsapp",
    title: "WhatsApp Business API",
    shortTitle: "WhatsApp",
    description: "Connect your Meta Cloud API WhatsApp Business number for customer messaging.",
    brandColor: "bg-[#25D366] text-white",
    badgeColor: "bg-[#E8F8EE] text-[#075E54] border-[#b5e7c8]",
    icon: WhatsAppIcon,
    placeholderName: "Noxira Sales WhatsApp",
    placeholderId: "+91 98112 34567",
    placeholderUsername: "noxira-sales-wa",
    labelId: "Registered Business Phone Number (E.164 format)",
    docsHint: "Meta Cloud API WABA — Connect one or more WhatsApp Business numbers.",
  },
  messenger: {
    slug: "messenger",
    title: "Facebook Messenger",
    shortTitle: "Messenger",
    description: "Connect your Facebook Page to receive and reply to Messenger conversations.",
    brandColor: "bg-[#0084FF] text-white",
    badgeColor: "bg-blue-50 text-blue-700 border-blue-200",
    icon: MessengerIcon,
    placeholderName: "Noxira Store Page",
    placeholderId: "fb_page_108492019",
    placeholderUsername: "@noxirastore",
    labelId: "Facebook Page ID",
    docsHint: "Meta Graph API — Connect one or more Facebook Pages independently.",
  },
  instagram: {
    slug: "instagram",
    title: "Instagram Direct",
    shortTitle: "Instagram",
    description: "Connect your Instagram Business account to handle DMs and story replies.",
    brandColor: "bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white",
    badgeColor: "bg-pink-50 text-pink-700 border-pink-200",
    icon: InstagramIcon,
    placeholderName: "Noxira Official IG",
    placeholderId: "ig_biz_9948201",
    placeholderUsername: "@noxira.official",
    labelId: "Instagram Business Account ID or Handle",
    docsHint: "Instagram Messaging API — Connect one or more professional accounts.",
  },
  telegram: {
    slug: "telegram",
    title: "Telegram Personal Account",
    shortTitle: "Telegram",
    description: "Sign in with your personal Telegram phone number, code, and optional 2FA password.",
    brandColor: "bg-[#2AABEE] text-white",
    badgeColor: "bg-sky-50 text-sky-700 border-sky-200",
    icon: TelegramIcon,
    placeholderName: "Personal Telegram Account",
    placeholderId: "+919876543210",
    placeholderUsername: "@username",
    labelId: "Telegram Phone Number",
    docsHint: "Telegram MTProto — Direct personal account sync into Unified Inbox.",
  },
  website_chat: {
    slug: "website_chat",
    title: "Website Live Chat",
    shortTitle: "Website Chat",
    description: "Managed automatically via Website Chat Widgets.",
    brandColor: "bg-indigo-600 text-white",
    badgeColor: "bg-indigo-50 text-indigo-700 border-indigo-200",
    icon: Radio,
    placeholderName: "Website Live Chat",
    placeholderId: "website-widget",
    placeholderUsername: "website-widget",
    labelId: "Widget Identifier",
    docsHint: "Managed automatically via Website Chat Widgets.",
  },
};

export const CONNECTABLE_PLATFORMS: Array<{
  routeSlug: string;
  channelType: SocialChannelType;
  title: string;
  shortTitle: string;
  description: string;
  brandColor: string;
  icon: React.ComponentType<{ className?: string }>;
  buttonLabel: string;
}> = [
  {
    routeSlug: "whatsapp",
    channelType: "whatsapp",
    title: CHANNEL_PLATFORM_CONFIGS.whatsapp.title,
    shortTitle: "WhatsApp",
    description: CHANNEL_PLATFORM_CONFIGS.whatsapp.description,
    brandColor: CHANNEL_PLATFORM_CONFIGS.whatsapp.brandColor,
    icon: WhatsAppIcon,
    buttonLabel: "Connect WhatsApp",
  },
  {
    routeSlug: "messenger",
    channelType: "messenger",
    title: CHANNEL_PLATFORM_CONFIGS.messenger.title,
    shortTitle: "Messenger",
    description: CHANNEL_PLATFORM_CONFIGS.messenger.description,
    brandColor: CHANNEL_PLATFORM_CONFIGS.messenger.brandColor,
    icon: MessengerIcon,
    buttonLabel: "Connect Messenger",
  },
  {
    routeSlug: "instagram",
    channelType: "instagram",
    title: CHANNEL_PLATFORM_CONFIGS.instagram.title,
    shortTitle: "Instagram",
    description: CHANNEL_PLATFORM_CONFIGS.instagram.description,
    brandColor: CHANNEL_PLATFORM_CONFIGS.instagram.brandColor,
    icon: InstagramIcon,
    buttonLabel: "Connect Instagram",
  },
  {
    routeSlug: "telegram",
    channelType: "telegram",
    title: "Telegram Personal Account",
    shortTitle: "Telegram Personal",
    description: "Sign in with your personal Telegram phone number, verification code, and optional 2FA.",
    brandColor: "bg-[#2AABEE] text-white",
    icon: TelegramIcon,
    buttonLabel: "Connect Personal Account",
  },
  {
    routeSlug: "telegram-bot",
    channelType: "telegram",
    title: "Telegram Bot",
    shortTitle: "Telegram Bot",
    description: "Connect multiple BotFather bots with dedicated webhooks into Unified Inbox.",
    brandColor: "bg-[#0088cc] text-white",
    icon: TelegramIcon,
    buttonLabel: "Connect Telegram Bot",
  },
];
