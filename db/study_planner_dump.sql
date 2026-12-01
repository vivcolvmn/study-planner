--
-- PostgreSQL database dump
--

\restrict 8TqSNmC5LuBhzRsXzLUr99rmFcjMr389lfqsztiaqYqtdVADn1FVjdSjcSA6jW2

-- Dumped from database version 17.12 (Homebrew)
-- Dumped by pg_dump version 17.12 (Homebrew)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: set_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: ai_generations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_generations (
    id bigint NOT NULL,
    plan_id bigint NOT NULL,
    user_id bigint NOT NULL,
    kind text NOT NULL,
    provider text NOT NULL,
    model text NOT NULL,
    inputs jsonb NOT NULL,
    assumptions jsonb DEFAULT '[]'::jsonb NOT NULL,
    output jsonb,
    status text DEFAULT 'success'::text NOT NULL,
    error_message text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    review_status text DEFAULT 'pending'::text NOT NULL,
    reviewed_at timestamp with time zone,
    duration_ms integer,
    CONSTRAINT ai_generations_kind_check CHECK ((kind = ANY (ARRAY['plan'::text, 'suggestions'::text, 'questions'::text]))),
    CONSTRAINT ai_generations_review_status_check CHECK ((review_status = ANY (ARRAY['pending'::text, 'accepted'::text, 'rejected'::text, 'superseded'::text, 'not_applicable'::text]))),
    CONSTRAINT ai_generations_status_check CHECK ((status = ANY (ARRAY['success'::text, 'error'::text])))
);


--
-- Name: ai_generations_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.ai_generations ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.ai_generations_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: availability; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.availability (
    id bigint NOT NULL,
    plan_id bigint NOT NULL,
    kind text NOT NULL,
    weekday smallint,
    on_date date,
    start_time time without time zone NOT NULL,
    end_time time without time zone NOT NULL,
    available boolean DEFAULT true NOT NULL,
    CONSTRAINT availability_check CHECK ((end_time > start_time)),
    CONSTRAINT availability_check1 CHECK ((((kind = 'weekly'::text) AND (weekday IS NOT NULL) AND (on_date IS NULL)) OR ((kind = 'exception'::text) AND (on_date IS NOT NULL) AND (weekday IS NULL)))),
    CONSTRAINT availability_kind_check CHECK ((kind = ANY (ARRAY['weekly'::text, 'exception'::text]))),
    CONSTRAINT availability_weekday_check CHECK (((weekday >= 0) AND (weekday <= 6)))
);


--
-- Name: availability_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.availability ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.availability_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: feedback; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.feedback (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    generation_id bigint,
    suggestion_id bigint,
    question_id bigint,
    rating smallint,
    correction text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT feedback_check CHECK ((num_nonnulls(generation_id, suggestion_id, question_id) = 1)),
    CONSTRAINT feedback_check1 CHECK (((rating IS NOT NULL) OR (correction IS NOT NULL))),
    CONSTRAINT feedback_rating_check CHECK (((rating >= 1) AND (rating <= 5)))
);


--
-- Name: feedback_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.feedback ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.feedback_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: outcomes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.outcomes (
    id bigint NOT NULL,
    subject_id bigint NOT NULL,
    description text NOT NULL,
    priority smallint DEFAULT 2 NOT NULL,
    target_date date,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT outcomes_priority_check CHECK (((priority >= 1) AND (priority <= 3)))
);


--
-- Name: outcomes_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.outcomes ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.outcomes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: plans; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.plans (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    title text NOT NULL,
    description text,
    start_date date NOT NULL,
    end_date date NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT plans_check CHECK ((end_date >= start_date)),
    CONSTRAINT plans_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'active'::text, 'archived'::text])))
);


--
-- Name: plans_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.plans ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.plans_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: practice_questions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.practice_questions (
    id bigint NOT NULL,
    subject_id bigint NOT NULL,
    outcome_id bigint,
    generation_id bigint,
    question text NOT NULL,
    answer text,
    source text DEFAULT 'ai'::text NOT NULL,
    review_status text DEFAULT 'unreviewed'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT practice_questions_review_status_check CHECK ((review_status = ANY (ARRAY['unreviewed'::text, 'approved'::text, 'edited'::text, 'rejected'::text]))),
    CONSTRAINT practice_questions_source_check CHECK ((source = ANY (ARRAY['ai'::text, 'manual'::text])))
);


--
-- Name: practice_questions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.practice_questions ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.practice_questions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: resources; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.resources (
    id bigint NOT NULL,
    subject_id bigint NOT NULL,
    outcome_id bigint,
    type text NOT NULL,
    title text NOT NULL,
    url text,
    notes text,
    estimated_minutes integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT resources_estimated_minutes_check CHECK (((estimated_minutes IS NULL) OR (estimated_minutes > 0))),
    CONSTRAINT resources_type_check CHECK ((type = ANY (ARRAY['reading'::text, 'video'::text, 'note'::text, 'exercise'::text])))
);


--
-- Name: resources_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.resources ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.resources_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: session_resources; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.session_resources (
    session_id bigint NOT NULL,
    resource_id bigint NOT NULL
);


--
-- Name: session_tasks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.session_tasks (
    session_id bigint NOT NULL,
    task_id bigint NOT NULL
);


--
-- Name: study_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.study_sessions (
    id bigint NOT NULL,
    plan_id bigint NOT NULL,
    generation_id bigint,
    session_date date NOT NULL,
    start_time time without time zone NOT NULL,
    duration_minutes integer NOT NULL,
    status text DEFAULT 'not_started'::text NOT NULL,
    source text DEFAULT 'manual'::text NOT NULL,
    locked boolean DEFAULT false NOT NULL,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT study_sessions_duration_minutes_check CHECK ((duration_minutes > 0)),
    CONSTRAINT study_sessions_source_check CHECK ((source = ANY (ARRAY['manual'::text, 'ai'::text, 'scheduler'::text]))),
    CONSTRAINT study_sessions_status_check CHECK ((status = ANY (ARRAY['not_started'::text, 'in_progress'::text, 'complete'::text])))
);


--
-- Name: study_sessions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.study_sessions ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.study_sessions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: subjects; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.subjects (
    id bigint NOT NULL,
    plan_id bigint NOT NULL,
    name text NOT NULL,
    description text,
    color text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: subjects_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.subjects ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.subjects_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: suggestions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.suggestions (
    id bigint NOT NULL,
    plan_id bigint NOT NULL,
    generation_id bigint,
    kind text NOT NULL,
    title text NOT NULL,
    rationale text,
    payload jsonb,
    status text DEFAULT 'pending'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    resolved_at timestamp with time zone,
    CONSTRAINT suggestions_kind_check CHECK ((kind = ANY (ARRAY['prioritize'::text, 'break_down'::text, 'focus_interval'::text, 'review'::text, 'other'::text]))),
    CONSTRAINT suggestions_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'accepted'::text, 'dismissed'::text, 'adapted'::text])))
);


--
-- Name: suggestions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.suggestions ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.suggestions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: task_resources; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.task_resources (
    task_id bigint NOT NULL,
    resource_id bigint NOT NULL
);


--
-- Name: tasks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tasks (
    id bigint NOT NULL,
    subject_id bigint NOT NULL,
    outcome_id bigint,
    parent_task_id bigint,
    title text NOT NULL,
    notes text,
    estimated_minutes integer DEFAULT 30 NOT NULL,
    deadline date,
    status text DEFAULT 'not_started'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT tasks_estimated_minutes_check CHECK ((estimated_minutes > 0)),
    CONSTRAINT tasks_status_check CHECK ((status = ANY (ARRAY['not_started'::text, 'in_progress'::text, 'complete'::text])))
);


--
-- Name: tasks_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tasks ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.tasks_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id bigint NOT NULL,
    email text NOT NULL,
    password_hash text NOT NULL,
    display_name text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.users ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.users_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Data for Name: ai_generations; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.ai_generations (id, plan_id, user_id, kind, provider, model, inputs, assumptions, output, status, error_message, created_at, review_status, reviewed_at, duration_ms) FROM stdin;
\.


--
-- Data for Name: availability; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.availability (id, plan_id, kind, weekday, on_date, start_time, end_time, available) FROM stdin;
1	1	weekly	1	\N	18:00:00	20:00:00	t
2	1	weekly	3	\N	18:00:00	20:00:00	t
3	1	weekly	4	\N	18:00:00	19:30:00	t
4	1	weekly	6	\N	10:00:00	12:30:00	t
5	1	weekly	0	\N	14:00:00	16:00:00	t
6	1	exception	\N	2026-12-06	00:00:00	23:59:00	f
7	1	exception	\N	2026-12-10	19:00:00	21:00:00	t
\.


--
-- Data for Name: feedback; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.feedback (id, user_id, generation_id, suggestion_id, question_id, rating, correction, created_at) FROM stdin;
\.


--
-- Data for Name: outcomes; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.outcomes (id, subject_id, description, priority, target_date, created_at) FROM stdin;
1	1	Explain the stages of cellular respiration	1	2026-12-11	2026-12-01 14:37:53.851649-08
2	1	Describe how photosynthesis stores energy	2	2026-12-18	2026-12-01 14:37:53.853227-08
3	2	Analyze the causes of World War I	1	2026-12-13	2026-12-01 14:37:53.884131-08
4	2	Compare two primary sources	3	2026-12-21	2026-12-01 14:37:53.884683-08
5	3	Run and interpret a t-test	2	2026-12-20	2026-12-01 14:37:53.896622-08
\.


--
-- Data for Name: plans; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.plans (id, user_id, title, description, start_date, end_date, status, created_at, updated_at) FROM stdin;
1	1	Fall Finals	Biology quiz, history essay and a statistics problem set.	2026-11-24	2026-12-25	active	2026-12-01 14:37:53.848201-08	2026-12-01 14:37:53.848201-08
\.


--
-- Data for Name: practice_questions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.practice_questions (id, subject_id, outcome_id, generation_id, question, answer, source, review_status, created_at, updated_at) FROM stdin;
1	1	1	\N	Where in the cell does glycolysis take place?	In the cytoplasm.	manual	approved	2026-12-01 14:37:53.994383-08	2026-12-01 14:37:53.994383-08
2	1	1	\N	What are the net products of glycolysis per glucose molecule?	Two ATP, two NADH and two pyruvate.	manual	approved	2026-12-01 14:37:53.994383-08	2026-12-01 14:37:53.994383-08
3	1	1	\N	Which stage of cellular respiration produces the most ATP?	Oxidative phosphorylation, the electron transport chain.	manual	approved	2026-12-01 14:37:53.994383-08	2026-12-01 14:37:53.994383-08
4	2	3	\N	Name two long-term causes of World War I.	For example militarism, the alliance system, imperial rivalry and nationalism.	manual	approved	2026-12-01 14:37:53.997913-08	2026-12-01 14:37:53.997913-08
5	3	5	\N	When would you use a paired t-test instead of an independent one?	When the two measurements come from the same subjects, such as before and after a change.	manual	approved	2026-12-01 14:37:53.999258-08	2026-12-01 14:37:53.999258-08
\.


--
-- Data for Name: resources; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.resources (id, subject_id, outcome_id, type, title, url, notes, estimated_minutes, created_at) FROM stdin;
1	1	1	reading	Textbook chapter 9: Cellular respiration	https://example.com/textbook/chapter-9	\N	40	2026-12-01 14:37:53.85552-08
2	1	1	video	Cellular respiration overview	https://example.com/videos/respiration	\N	20	2026-12-01 14:37:53.858447-08
3	1	1	exercise	End-of-chapter problems	\N	\N	30	2026-12-01 14:37:53.860237-08
4	1	1	note	My lecture notes	\N	Notes from weeks 7 to 9.	\N	2026-12-01 14:37:53.861917-08
5	1	2	video	Photosynthesis in ten minutes	https://example.com/videos/photosynthesis	\N	10	2026-12-01 14:37:53.863468-08
6	2	3	reading	Chapter 5: The road to war	https://example.com/textbook/chapter-5	\N	50	2026-12-01 14:37:53.885863-08
7	2	3	video	WWI documentary excerpt	https://example.com/videos/wwi	\N	30	2026-12-01 14:37:53.887242-08
8	3	5	exercise	Practice dataset: sleep and grades	\N	\N	40	2026-12-01 14:37:53.897677-08
\.


--
-- Data for Name: session_resources; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.session_resources (session_id, resource_id) FROM stdin;
\.


--
-- Data for Name: session_tasks; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.session_tasks (session_id, task_id) FROM stdin;
1	1
2	3
3	8
4	8
5	4
5	5
6	5
6	9
7	9
8	12
9	6
10	6
11	10
12	10
13	10
13	7
14	11
15	11
15	13
\.


--
-- Data for Name: study_sessions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.study_sessions (id, plan_id, generation_id, session_date, start_time, duration_minutes, status, source, locked, notes, created_at, updated_at) FROM stdin;
1	1	\N	2026-11-26	18:00:00	60	complete	manual	t	Read chapter 9	2026-12-01 14:37:53.920527-08	2026-12-01 14:37:53.936972-08
2	1	\N	2026-11-28	18:30:00	60	complete	manual	t	Summarize my notes	2026-12-01 14:37:53.942425-08	2026-12-01 14:37:53.947128-08
3	1	\N	2026-11-30	19:00:00	45	not_started	manual	t	Read the primary source packet	2026-12-01 14:37:53.951911-08	2026-12-01 14:37:53.951911-08
4	1	\N	2026-12-02	18:00:00	45	not_started	scheduler	f	\N	2026-12-01 14:37:53.980813-08	2026-12-01 14:37:53.980813-08
5	1	\N	2026-12-02	18:45:00	75	not_started	scheduler	f	\N	2026-12-01 14:37:53.980813-08	2026-12-01 14:37:53.980813-08
6	1	\N	2026-12-03	18:00:00	90	not_started	scheduler	f	\N	2026-12-01 14:37:53.980813-08	2026-12-01 14:37:53.980813-08
7	1	\N	2026-12-05	10:00:00	15	not_started	scheduler	f	\N	2026-12-01 14:37:53.980813-08	2026-12-01 14:37:53.980813-08
8	1	\N	2026-12-05	10:15:00	90	not_started	scheduler	f	\N	2026-12-01 14:37:53.980813-08	2026-12-01 14:37:53.980813-08
9	1	\N	2026-12-05	11:45:00	45	not_started	scheduler	f	\N	2026-12-01 14:37:53.980813-08	2026-12-01 14:37:53.980813-08
10	1	\N	2026-12-07	18:00:00	15	not_started	scheduler	f	\N	2026-12-01 14:37:53.980813-08	2026-12-01 14:37:53.980813-08
11	1	\N	2026-12-07	18:15:00	90	not_started	scheduler	f	\N	2026-12-01 14:37:53.980813-08	2026-12-01 14:37:53.980813-08
12	1	\N	2026-12-07	19:45:00	15	not_started	scheduler	f	\N	2026-12-01 14:37:53.980813-08	2026-12-01 14:37:53.980813-08
13	1	\N	2026-12-09	18:00:00	75	not_started	scheduler	f	\N	2026-12-01 14:37:53.980813-08	2026-12-01 14:37:53.980813-08
14	1	\N	2026-12-09	19:15:00	45	not_started	scheduler	f	\N	2026-12-01 14:37:53.980813-08	2026-12-01 14:37:53.980813-08
15	1	\N	2026-12-10	18:00:00	45	not_started	scheduler	f	\N	2026-12-01 14:37:53.980813-08	2026-12-01 14:37:53.980813-08
\.


--
-- Data for Name: subjects; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.subjects (id, plan_id, name, description, color, created_at) FROM stdin;
1	1	Biology	Cell energy: respiration and photosynthesis.	#2f855a	2026-12-01 14:37:53.850249-08
2	1	History	World War I essay.	#2b6cb0	2026-12-01 14:37:53.883655-08
3	1	Statistics	Hypothesis testing.	#6b46c1	2026-12-01 14:37:53.896119-08
\.


--
-- Data for Name: suggestions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.suggestions (id, plan_id, generation_id, kind, title, rationale, payload, status, created_at, resolved_at) FROM stdin;
\.


--
-- Data for Name: task_resources; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.task_resources (task_id, resource_id) FROM stdin;
1	1
3	4
4	3
6	5
9	6
12	8
\.


--
-- Data for Name: tasks; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.tasks (id, subject_id, outcome_id, parent_task_id, title, notes, estimated_minutes, deadline, status, created_at, updated_at) FROM stdin;
1	1	1	\N	Read chapter 9	\N	60	2026-11-28	complete	2026-12-01 14:37:53.866087-08	2026-12-01 14:37:53.866087-08
2	1	1	\N	Quiz prep: respiration	\N	180	2026-12-05	not_started	2026-12-01 14:37:53.870194-08	2026-12-01 14:37:53.870194-08
3	1	\N	2	Summarize my notes	\N	60	\N	complete	2026-12-01 14:37:53.872811-08	2026-12-01 14:37:53.872811-08
4	1	\N	2	Work through practice problems	\N	60	\N	in_progress	2026-12-01 14:37:53.875737-08	2026-12-01 14:37:53.875737-08
5	1	\N	2	Timed mock quiz	\N	60	\N	not_started	2026-12-01 14:37:53.878049-08	2026-12-01 14:37:53.878049-08
6	1	2	\N	Read chapter 10: photosynthesis	\N	60	2026-12-11	not_started	2026-12-01 14:37:53.880146-08	2026-12-01 14:37:53.880146-08
7	1	2	\N	Draw the photosynthesis diagram from memory	\N	30	2026-12-15	not_started	2026-12-01 14:37:53.882302-08	2026-12-01 14:37:53.882302-08
8	2	4	\N	Read the primary source packet	\N	45	2026-11-29	not_started	2026-12-01 14:37:53.888591-08	2026-12-01 14:37:53.888591-08
9	2	3	\N	Outline the essay	\N	60	2026-12-07	in_progress	2026-12-01 14:37:53.890811-08	2026-12-01 14:37:53.890811-08
10	2	3	\N	Write the essay draft	\N	150	2026-12-13	not_started	2026-12-01 14:37:53.893045-08	2026-12-01 14:37:53.893045-08
11	2	3	\N	Revise and proofread	\N	60	2026-12-17	not_started	2026-12-01 14:37:53.894854-08	2026-12-01 14:37:53.894854-08
12	3	5	\N	Problem set 4	\N	90	2026-12-09	not_started	2026-12-01 14:37:53.899256-08	2026-12-01 14:37:53.899256-08
13	3	5	\N	Review the formula sheet	\N	30	\N	not_started	2026-12-01 14:37:53.901342-08	2026-12-01 14:37:53.901342-08
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.users (id, email, password_hash, display_name, created_at) FROM stdin;
1	demo@studyplanner.test	$2b$12$Q.852pEobthb2iS3rjNjXO.m69B/8SwJVzNVSwNqnKO5rULfZDOny	Demo Learner	2026-12-01 14:37:53.845179-08
\.


--
-- Name: ai_generations_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.ai_generations_id_seq', 1, false);


--
-- Name: availability_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.availability_id_seq', 7, true);


--
-- Name: feedback_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.feedback_id_seq', 1, false);


--
-- Name: outcomes_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.outcomes_id_seq', 5, true);


--
-- Name: plans_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.plans_id_seq', 1, true);


--
-- Name: practice_questions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.practice_questions_id_seq', 5, true);


--
-- Name: resources_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.resources_id_seq', 8, true);


--
-- Name: study_sessions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.study_sessions_id_seq', 15, true);


--
-- Name: subjects_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.subjects_id_seq', 3, true);


--
-- Name: suggestions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.suggestions_id_seq', 1, false);


--
-- Name: tasks_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.tasks_id_seq', 13, true);


--
-- Name: users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.users_id_seq', 1, true);


--
-- Name: ai_generations ai_generations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_generations
    ADD CONSTRAINT ai_generations_pkey PRIMARY KEY (id);


--
-- Name: availability availability_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.availability
    ADD CONSTRAINT availability_pkey PRIMARY KEY (id);


--
-- Name: feedback feedback_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.feedback
    ADD CONSTRAINT feedback_pkey PRIMARY KEY (id);


--
-- Name: outcomes outcomes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.outcomes
    ADD CONSTRAINT outcomes_pkey PRIMARY KEY (id);


--
-- Name: plans plans_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.plans
    ADD CONSTRAINT plans_pkey PRIMARY KEY (id);


--
-- Name: practice_questions practice_questions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.practice_questions
    ADD CONSTRAINT practice_questions_pkey PRIMARY KEY (id);


--
-- Name: resources resources_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.resources
    ADD CONSTRAINT resources_pkey PRIMARY KEY (id);


--
-- Name: session_resources session_resources_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_resources
    ADD CONSTRAINT session_resources_pkey PRIMARY KEY (session_id, resource_id);


--
-- Name: session_tasks session_tasks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_tasks
    ADD CONSTRAINT session_tasks_pkey PRIMARY KEY (session_id, task_id);


--
-- Name: study_sessions study_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_sessions
    ADD CONSTRAINT study_sessions_pkey PRIMARY KEY (id);


--
-- Name: subjects subjects_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subjects
    ADD CONSTRAINT subjects_pkey PRIMARY KEY (id);


--
-- Name: suggestions suggestions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.suggestions
    ADD CONSTRAINT suggestions_pkey PRIMARY KEY (id);


--
-- Name: task_resources task_resources_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_resources
    ADD CONSTRAINT task_resources_pkey PRIMARY KEY (task_id, resource_id);


--
-- Name: tasks tasks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_pkey PRIMARY KEY (id);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: ai_generations_plan_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ai_generations_plan_idx ON public.ai_generations USING btree (plan_id);


--
-- Name: ai_generations_plan_kind_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ai_generations_plan_kind_idx ON public.ai_generations USING btree (plan_id, kind, created_at DESC);


--
-- Name: availability_plan_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX availability_plan_idx ON public.availability USING btree (plan_id);


--
-- Name: feedback_user_generation_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX feedback_user_generation_uq ON public.feedback USING btree (user_id, generation_id) WHERE (generation_id IS NOT NULL);


--
-- Name: feedback_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX feedback_user_idx ON public.feedback USING btree (user_id);


--
-- Name: feedback_user_question_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX feedback_user_question_uq ON public.feedback USING btree (user_id, question_id) WHERE (question_id IS NOT NULL);


--
-- Name: feedback_user_suggestion_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX feedback_user_suggestion_uq ON public.feedback USING btree (user_id, suggestion_id) WHERE (suggestion_id IS NOT NULL);


--
-- Name: outcomes_subject_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX outcomes_subject_idx ON public.outcomes USING btree (subject_id);


--
-- Name: plans_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX plans_user_idx ON public.plans USING btree (user_id);


--
-- Name: practice_questions_subject_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX practice_questions_subject_idx ON public.practice_questions USING btree (subject_id);


--
-- Name: resources_subject_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX resources_subject_idx ON public.resources USING btree (subject_id);


--
-- Name: session_resources_resource_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX session_resources_resource_idx ON public.session_resources USING btree (resource_id);


--
-- Name: session_tasks_task_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX session_tasks_task_idx ON public.session_tasks USING btree (task_id);


--
-- Name: study_sessions_plan_date_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX study_sessions_plan_date_idx ON public.study_sessions USING btree (plan_id, session_date);


--
-- Name: subjects_plan_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX subjects_plan_idx ON public.subjects USING btree (plan_id);


--
-- Name: suggestions_plan_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX suggestions_plan_idx ON public.suggestions USING btree (plan_id);


--
-- Name: tasks_outcome_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX tasks_outcome_idx ON public.tasks USING btree (outcome_id);


--
-- Name: tasks_parent_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX tasks_parent_idx ON public.tasks USING btree (parent_task_id);


--
-- Name: tasks_subject_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX tasks_subject_idx ON public.tasks USING btree (subject_id);


--
-- Name: users_email_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX users_email_unique ON public.users USING btree (lower(email));


--
-- Name: plans plans_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER plans_updated BEFORE UPDATE ON public.plans FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: practice_questions practice_questions_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER practice_questions_updated BEFORE UPDATE ON public.practice_questions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: study_sessions study_sessions_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER study_sessions_updated BEFORE UPDATE ON public.study_sessions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: tasks tasks_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER tasks_updated BEFORE UPDATE ON public.tasks FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: ai_generations ai_generations_plan_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_generations
    ADD CONSTRAINT ai_generations_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES public.plans(id) ON DELETE CASCADE;


--
-- Name: ai_generations ai_generations_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_generations
    ADD CONSTRAINT ai_generations_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: availability availability_plan_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.availability
    ADD CONSTRAINT availability_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES public.plans(id) ON DELETE CASCADE;


--
-- Name: feedback feedback_generation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.feedback
    ADD CONSTRAINT feedback_generation_id_fkey FOREIGN KEY (generation_id) REFERENCES public.ai_generations(id) ON DELETE CASCADE;


--
-- Name: feedback feedback_question_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.feedback
    ADD CONSTRAINT feedback_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.practice_questions(id) ON DELETE CASCADE;


--
-- Name: feedback feedback_suggestion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.feedback
    ADD CONSTRAINT feedback_suggestion_id_fkey FOREIGN KEY (suggestion_id) REFERENCES public.suggestions(id) ON DELETE CASCADE;


--
-- Name: feedback feedback_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.feedback
    ADD CONSTRAINT feedback_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: outcomes outcomes_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.outcomes
    ADD CONSTRAINT outcomes_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE CASCADE;


--
-- Name: plans plans_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.plans
    ADD CONSTRAINT plans_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: practice_questions practice_questions_generation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.practice_questions
    ADD CONSTRAINT practice_questions_generation_id_fkey FOREIGN KEY (generation_id) REFERENCES public.ai_generations(id) ON DELETE SET NULL;


--
-- Name: practice_questions practice_questions_outcome_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.practice_questions
    ADD CONSTRAINT practice_questions_outcome_id_fkey FOREIGN KEY (outcome_id) REFERENCES public.outcomes(id) ON DELETE SET NULL;


--
-- Name: practice_questions practice_questions_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.practice_questions
    ADD CONSTRAINT practice_questions_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE CASCADE;


--
-- Name: resources resources_outcome_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.resources
    ADD CONSTRAINT resources_outcome_id_fkey FOREIGN KEY (outcome_id) REFERENCES public.outcomes(id) ON DELETE SET NULL;


--
-- Name: resources resources_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.resources
    ADD CONSTRAINT resources_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE CASCADE;


--
-- Name: session_resources session_resources_resource_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_resources
    ADD CONSTRAINT session_resources_resource_id_fkey FOREIGN KEY (resource_id) REFERENCES public.resources(id) ON DELETE CASCADE;


--
-- Name: session_resources session_resources_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_resources
    ADD CONSTRAINT session_resources_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.study_sessions(id) ON DELETE CASCADE;


--
-- Name: session_tasks session_tasks_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_tasks
    ADD CONSTRAINT session_tasks_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.study_sessions(id) ON DELETE CASCADE;


--
-- Name: session_tasks session_tasks_task_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_tasks
    ADD CONSTRAINT session_tasks_task_id_fkey FOREIGN KEY (task_id) REFERENCES public.tasks(id) ON DELETE CASCADE;


--
-- Name: study_sessions study_sessions_generation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_sessions
    ADD CONSTRAINT study_sessions_generation_id_fkey FOREIGN KEY (generation_id) REFERENCES public.ai_generations(id) ON DELETE SET NULL;


--
-- Name: study_sessions study_sessions_plan_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_sessions
    ADD CONSTRAINT study_sessions_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES public.plans(id) ON DELETE CASCADE;


--
-- Name: subjects subjects_plan_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subjects
    ADD CONSTRAINT subjects_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES public.plans(id) ON DELETE CASCADE;


--
-- Name: suggestions suggestions_generation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.suggestions
    ADD CONSTRAINT suggestions_generation_id_fkey FOREIGN KEY (generation_id) REFERENCES public.ai_generations(id) ON DELETE SET NULL;


--
-- Name: suggestions suggestions_plan_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.suggestions
    ADD CONSTRAINT suggestions_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES public.plans(id) ON DELETE CASCADE;


--
-- Name: task_resources task_resources_resource_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_resources
    ADD CONSTRAINT task_resources_resource_id_fkey FOREIGN KEY (resource_id) REFERENCES public.resources(id) ON DELETE CASCADE;


--
-- Name: task_resources task_resources_task_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_resources
    ADD CONSTRAINT task_resources_task_id_fkey FOREIGN KEY (task_id) REFERENCES public.tasks(id) ON DELETE CASCADE;


--
-- Name: tasks tasks_outcome_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_outcome_id_fkey FOREIGN KEY (outcome_id) REFERENCES public.outcomes(id) ON DELETE SET NULL;


--
-- Name: tasks tasks_parent_task_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_parent_task_id_fkey FOREIGN KEY (parent_task_id) REFERENCES public.tasks(id) ON DELETE CASCADE;


--
-- Name: tasks tasks_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict 8TqSNmC5LuBhzRsXzLUr99rmFcjMr389lfqsztiaqYqtdVADn1FVjdSjcSA6jW2

