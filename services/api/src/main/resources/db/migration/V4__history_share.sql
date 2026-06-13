create table report_share (
    share_id varchar(40) primary key,
    assessment_id varchar(40) not null references assessment(assessment_id),
    owner_type varchar(10) not null,
    owner_id varchar(40) not null,
    permission varchar(20) not null,
    expires_at timestamp with time zone not null,
    created_at timestamp with time zone not null default current_timestamp
);

create index idx_share_assessment on report_share(assessment_id);
