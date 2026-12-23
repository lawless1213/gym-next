"use client";

import { useAuth } from "@/hooks/useAuth";
import { useRecords } from "@/hooks/useServices/useRecords";
import TotalRecords from "./TotalRecords";
import RecordsList from "./RecordsList";
import StrengthCard from "./StrengthCard";

export default function Records() {
  const { user } = useAuth();
  const userId = user?.uid;

  const { data, isLoading: loading } = useRecords({ userId });

  const records = data ? Object.values(data) : [];

  return (
    <>
      <StrengthCard records={data ?? {}} />
      <RecordsList
        records={records}
        loading={loading}
      />
      <TotalRecords
        records={records}
        loading={loading}
      />
    </>
  );
}
