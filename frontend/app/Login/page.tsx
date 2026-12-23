import React, { Suspense } from "react";
import LoginModal from "@/components/auth/LoginModal";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <LoginModal />
    </Suspense>
  );
}
