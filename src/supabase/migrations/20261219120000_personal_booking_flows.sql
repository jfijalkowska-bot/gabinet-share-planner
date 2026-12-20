CREATE TABLE public.public_booking_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  office_id UUID REFERENCES public.office_profiles(id) ON DELETE SET NULL,
  service_id UUID REFERENCES public.therapist_services(id) ON DELETE SET NULL,
  booking_type TEXT NOT NULL CHECK (booking_type IN ('appointment', 'office_rental')),
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  client_name TEXT NOT NULL CHECK (length(trim(client_name)) BETWEEN 2 AND 120),
  client_email TEXT NOT NULL CHECK (length(trim(client_email)) <= 254),
  client_phone TEXT CHECK (client_phone IS NULL OR length(trim(client_phone)) <= 40),
  status TEXT NOT NULL CHECK (status IN ('confirmed', 'pending', 'rejected', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT public_booking_requests_valid_interval CHECK (end_time > start_time),
  CONSTRAINT public_booking_requests_provider_type CHECK (
    (booking_type = 'appointment' AND office_id IS NULL AND service_id IS NOT NULL AND status = 'confirmed')
    OR
    (booking_type = 'office_rental' AND office_id IS NOT NULL AND service_id IS NULL AND status = 'pending')
  )
);

CREATE INDEX public_booking_requests_provider_time_idx
  ON public.public_booking_requests (provider_id, start_time, end_time);

ALTER TABLE public.public_booking_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Providers can view own booking requests"
  ON public.public_booking_requests FOR SELECT TO authenticated
  USING (provider_id = auth.uid());

CREATE POLICY "Providers can update status of own booking requests"
  ON public.public_booking_requests FOR UPDATE TO authenticated
  USING (provider_id = auth.uid())
  WITH CHECK (provider_id = auth.uid());

ALTER TABLE public.availability_slots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active availability"
  ON public.availability_slots FOR SELECT TO anon, authenticated
  USING (is_active = true);

CREATE OR REPLACE FUNCTION public.prevent_public_booking_request_edits()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.provider_id IS DISTINCT FROM OLD.provider_id
    OR NEW.office_id IS DISTINCT FROM OLD.office_id
    OR NEW.service_id IS DISTINCT FROM OLD.service_id
    OR NEW.booking_type IS DISTINCT FROM OLD.booking_type
    OR NEW.start_time IS DISTINCT FROM OLD.start_time
    OR NEW.end_time IS DISTINCT FROM OLD.end_time
    OR NEW.client_name IS DISTINCT FROM OLD.client_name
    OR NEW.client_email IS DISTINCT FROM OLD.client_email
    OR NEW.client_phone IS DISTINCT FROM OLD.client_phone
    OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Only the booking status can be changed';
  END IF;

  IF NEW.status NOT IN ('confirmed', 'rejected', 'cancelled') THEN
    RAISE EXCEPTION 'Invalid booking status';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER public_booking_requests_status_only
  BEFORE UPDATE ON public.public_booking_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_public_booking_request_edits();

CREATE OR REPLACE FUNCTION public.get_public_business_profile(p_provider_id UUID)
RETURNS JSONB
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT jsonb_build_object(
    'therapist',
    (
      SELECT jsonb_build_object(
        'user_id', tp.user_id,
        'first_name', tp.first_name,
        'last_name', tp.last_name,
        'specialization', tp.specialization,
        'bio', tp.bio,
        'avatar_url', tp.avatar_url,
        'experience_years', tp.experience_years,
        'price_per_hour', tp.price_per_hour
      )
      FROM public.therapist_profiles tp
      WHERE tp.user_id = p_provider_id
    ),
    'offices',
    COALESCE(
      (
        SELECT jsonb_agg(jsonb_build_object(
          'id', op.id,
          'name', op.name,
          'description', op.description,
          'city', op.city,
          'address', op.address,
          'capacity', op.capacity,
          'price_per_hour', op.price_per_hour,
          'equipment', op.equipment,
          'images', op.images,
          'cleaning_included', op.cleaning_included
        ))
        FROM public.office_profiles op
        WHERE op.owner_id = p_provider_id
          AND COALESCE(op.is_active, false)
      ),
      '[]'::jsonb
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.get_public_office_profile(p_office_id UUID)
RETURNS JSONB
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT jsonb_build_object(
    'provider_id', op.owner_id,
    'office', jsonb_build_object(
      'id', op.id,
      'name', op.name,
      'description', op.description,
      'city', op.city,
      'address', op.address,
      'capacity', op.capacity,
      'price_per_hour', op.price_per_hour,
      'equipment', op.equipment,
      'images', op.images,
      'cleaning_included', op.cleaning_included
    )
  )
  FROM public.office_profiles op
  WHERE op.id = p_office_id
    AND COALESCE(op.is_active, false);
$$;

CREATE OR REPLACE FUNCTION public.get_public_booking_slots(
  p_provider_id UUID,
  p_booking_type TEXT,
  p_office_id UUID DEFAULT NULL,
  p_service_id UUID DEFAULT NULL,
  p_from DATE DEFAULT (now() AT TIME ZONE 'Europe/Warsaw')::date,
  p_days INTEGER DEFAULT 60,
  p_duration_minutes INTEGER DEFAULT 60
)
RETURNS TABLE (start_time TIMESTAMPTZ, end_time TIMESTAMPTZ)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  slot_duration INTEGER;
  interval_minutes INTEGER;
BEGIN
  IF p_booking_type NOT IN ('appointment', 'office_rental')
    OR p_days < 1 OR p_days > 60
    OR p_from < (now() AT TIME ZONE 'Europe/Warsaw')::date
    OR (p_booking_type = 'appointment' AND (p_service_id IS NULL OR p_office_id IS NOT NULL))
    OR (p_booking_type = 'office_rental' AND (p_office_id IS NULL OR p_service_id IS NOT NULL
      OR p_duration_minutes NOT IN (60, 120, 180, 240, 480)))
    OR (p_booking_type = 'appointment' AND p_duration_minutes <> 60) THEN
    RAISE EXCEPTION 'Invalid booking search';
  END IF;

  IF p_booking_type = 'appointment' THEN
    SELECT ts.duration_minutes
      INTO slot_duration
      FROM public.therapist_services ts
      WHERE ts.id = p_service_id
        AND ts.therapist_id = p_provider_id
        AND ts.is_active;

    IF slot_duration IS NULL THEN
      RAISE EXCEPTION 'Service not found';
    END IF;
    interval_minutes := 15;
  ELSE
    IF NOT EXISTS (
      SELECT 1
      FROM public.office_profiles op
      WHERE op.id = p_office_id
        AND op.owner_id = p_provider_id
        AND COALESCE(op.is_active, false)
    ) THEN
      RAISE EXCEPTION 'Office not found';
    END IF;
    slot_duration := p_duration_minutes;
    interval_minutes := 60;
  END IF;

  RETURN QUERY
  WITH candidate_slots AS (
    SELECT
      (starts.slot_start AT TIME ZONE 'Europe/Warsaw') AS slot_start,
      ((starts.slot_start + make_interval(mins => slot_duration)) AT TIME ZONE 'Europe/Warsaw') AS slot_end
    FROM generate_series(p_from, p_from + (p_days - 1), interval '1 day') AS dates(day)
    JOIN public.availability_slots slots
      ON slots.provider_id = p_provider_id
      AND slots.provider_type = CASE p_booking_type
        WHEN 'appointment' THEN 'therapist'
        ELSE 'office'
      END
      AND slots.is_active
      AND slots.day_of_week = EXTRACT(DOW FROM dates.day)::INTEGER
    CROSS JOIN LATERAL generate_series(
      (dates.day + slots.start_time::time)::timestamp,
      (dates.day + slots.end_time::time - make_interval(mins => slot_duration))::timestamp,
      make_interval(mins => interval_minutes)
    ) AS starts(slot_start)
    WHERE (starts.slot_start AT TIME ZONE 'Europe/Warsaw') > now()
  )
  SELECT c.slot_start, c.slot_end
  FROM candidate_slots c
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.public_booking_requests r
    WHERE r.provider_id = p_provider_id
      AND r.status IN ('confirmed', 'pending')
      AND tstzrange(r.start_time, r.end_time, '[)') && tstzrange(c.slot_start, c.slot_end, '[)')
  )
  AND NOT EXISTS (
    SELECT 1
    FROM public.bookings b
    WHERE b.provider_id = p_provider_id
      AND COALESCE(b.status, 'pending') NOT IN ('rejected', 'cancelled')
      AND tstzrange(b.start_time, b.end_time, '[)') && tstzrange(c.slot_start, c.slot_end, '[)')
  )
  AND NOT EXISTS (
    SELECT 1
    FROM public.appointments a
    WHERE a.provider_id = p_provider_id
      AND COALESCE(a.status, 'confirmed') NOT IN ('rejected', 'cancelled')
      AND tstzrange(a.start_time, a.end_time, '[)') && tstzrange(c.slot_start, c.slot_end, '[)')
  )
  ORDER BY c.slot_start;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_public_booking_request(
  p_provider_id UUID,
  p_booking_type TEXT,
  p_start_time TIMESTAMPTZ,
  p_end_time TIMESTAMPTZ,
  p_client_name TEXT,
  p_client_email TEXT,
  p_client_phone TEXT DEFAULT NULL,
  p_office_id UUID DEFAULT NULL,
  p_service_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  request_id UUID;
  duration_minutes INTEGER;
  provider_type TEXT;
  local_start TIMESTAMP;
  local_end TIMESTAMP;
BEGIN
  IF p_provider_id IS NULL
    OR p_booking_type NOT IN ('appointment', 'office_rental')
    OR p_start_time <= now()
    OR p_end_time <= p_start_time
    OR p_end_time > p_start_time + interval '8 hours'
    OR length(trim(COALESCE(p_client_name, ''))) NOT BETWEEN 2 AND 120
    OR length(trim(COALESCE(p_client_email, ''))) > 254
    OR trim(COALESCE(p_client_email, '')) !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'
    OR length(trim(COALESCE(p_client_phone, ''))) > 40 THEN
    RAISE EXCEPTION 'Invalid booking details';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(p_provider_id::text, 0));

  local_start := p_start_time AT TIME ZONE 'Europe/Warsaw';
  local_end := p_end_time AT TIME ZONE 'Europe/Warsaw';

  IF local_start::date <> local_end::date THEN
    RAISE EXCEPTION 'Bookings must fit within one local day';
  END IF;

  IF p_booking_type = 'appointment' THEN
    IF p_service_id IS NULL OR p_office_id IS NOT NULL THEN
      RAISE EXCEPTION 'Invalid appointment details';
    END IF;

    SELECT ts.duration_minutes
      INTO duration_minutes
      FROM public.therapist_services ts
      WHERE ts.id = p_service_id
        AND ts.therapist_id = p_provider_id
        AND ts.is_active;

    IF duration_minutes IS NULL
      OR p_end_time - p_start_time <> make_interval(mins => duration_minutes) THEN
      RAISE EXCEPTION 'Invalid service duration';
    END IF;

    provider_type := 'therapist';
  ELSE
    IF p_office_id IS NULL OR p_service_id IS NOT NULL
      OR EXTRACT(EPOCH FROM (p_end_time - p_start_time))::INTEGER % 3600 <> 0 THEN
      RAISE EXCEPTION 'Invalid rental details';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM public.office_profiles op
      WHERE op.id = p_office_id
        AND op.owner_id = p_provider_id
        AND COALESCE(op.is_active, false)
    ) THEN
      RAISE EXCEPTION 'Office not found';
    END IF;

    provider_type := 'office';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.availability_slots s
    WHERE s.provider_id = p_provider_id
      AND s.provider_type = provider_type
      AND s.is_active
      AND s.day_of_week = EXTRACT(DOW FROM local_start)::INTEGER
      AND s.start_time::time <= local_start::time
      AND s.end_time::time >= local_end::time
  ) THEN
    RAISE EXCEPTION 'Requested time is outside availability';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.public_booking_requests r
    WHERE r.provider_id = p_provider_id
      AND r.status IN ('confirmed', 'pending')
      AND tstzrange(r.start_time, r.end_time, '[)') && tstzrange(p_start_time, p_end_time, '[)')
  ) OR EXISTS (
    SELECT 1
    FROM public.bookings b
    WHERE b.provider_id = p_provider_id
      AND COALESCE(b.status, 'pending') NOT IN ('rejected', 'cancelled')
      AND tstzrange(b.start_time, b.end_time, '[)') && tstzrange(p_start_time, p_end_time, '[)')
  ) OR EXISTS (
    SELECT 1
    FROM public.appointments a
    WHERE a.provider_id = p_provider_id
      AND COALESCE(a.status, 'confirmed') NOT IN ('rejected', 'cancelled')
      AND tstzrange(a.start_time, a.end_time, '[)') && tstzrange(p_start_time, p_end_time, '[)')
  ) THEN
    RAISE EXCEPTION 'Requested time is no longer available';
  END IF;

  INSERT INTO public.public_booking_requests (
    provider_id,
    office_id,
    service_id,
    booking_type,
    start_time,
    end_time,
    client_name,
    client_email,
    client_phone,
    status
  )
  VALUES (
    p_provider_id,
    p_office_id,
    p_service_id,
    p_booking_type,
    p_start_time,
    p_end_time,
    trim(p_client_name),
    trim(p_client_email),
    NULLIF(trim(COALESCE(p_client_phone, '')), ''),
    CASE p_booking_type WHEN 'appointment' THEN 'confirmed' ELSE 'pending' END
  )
  RETURNING id INTO request_id;

  INSERT INTO public.notifications (user_id, title, message, type)
  VALUES (
    p_provider_id,
    CASE p_booking_type WHEN 'appointment' THEN 'Nowy zapis na wizytę' ELSE 'Nowa prośba o wynajem gabinetu' END,
    format(
      '%s — %s, %s',
      trim(p_client_name),
      to_char(p_start_time AT TIME ZONE 'Europe/Warsaw', 'DD.MM.YYYY'),
      to_char(p_start_time AT TIME ZONE 'Europe/Warsaw', 'HH24:MI')
    ),
    'appointment'
  );

  RETURN request_id;
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_business_profile(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_public_office_profile(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_public_booking_slots(UUID, TEXT, UUID, UUID, DATE, INTEGER, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_public_booking_request(UUID, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT, TEXT, TEXT, UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_business_profile(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_office_profile(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_booking_slots(UUID, TEXT, UUID, UUID, DATE, INTEGER, INTEGER) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_public_booking_request(UUID, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT, TEXT, TEXT, UUID, UUID) TO anon, authenticated;

GRANT SELECT, UPDATE ON public.public_booking_requests TO authenticated;
