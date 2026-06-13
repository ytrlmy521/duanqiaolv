alter table assessment_image
    add column measurements ${json_type};

create table assessment_artifact (
    artifact_id varchar(40) primary key,
    assessment_id varchar(40) not null references assessment(assessment_id),
    artifact_type varchar(32) not null,
    artifact_key varchar(80),
    payload ${json_type} not null,
    report_version int not null default 0,
    created_at timestamp with time zone not null default current_timestamp
);

create index idx_assessment_artifact_assessment on assessment_artifact(assessment_id, created_at asc);
create index idx_assessment_artifact_type on assessment_artifact(assessment_id, artifact_type, created_at desc);
