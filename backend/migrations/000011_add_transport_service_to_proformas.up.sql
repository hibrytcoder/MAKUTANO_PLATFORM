ALTER TABLE proforma_invoices
ADD COLUMN transport_service_id UUID
REFERENCES transport_services(id);
