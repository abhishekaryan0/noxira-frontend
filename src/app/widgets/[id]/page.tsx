"use client";

import React from "react";
import { useParams } from "next/navigation";
import { ClientLayout } from "@/components/client/ClientLayout";
import { WidgetBuilder } from "@/components/widgets/WidgetBuilder";

export default function EditWidgetPage() {
  const params = useParams();
  const id = typeof params?.id === "string" ? params.id : "";

  return (
    <ClientLayout>
      <WidgetBuilder widgetId={id} />
    </ClientLayout>
  );
}
