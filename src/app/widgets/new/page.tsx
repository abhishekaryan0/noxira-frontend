"use client";

import React from "react";
import { ClientLayout } from "@/components/client/ClientLayout";
import { WidgetBuilder } from "@/components/widgets/WidgetBuilder";

export default function NewWidgetPage() {
  return (
    <ClientLayout>
      <WidgetBuilder />
    </ClientLayout>
  );
}
