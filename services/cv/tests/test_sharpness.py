from app.quality.sharpness import check_sharpness


def test_sharp_scores_higher_than_blurred(
    sharp_image,
    blurred_image,
) -> None:
    sharp_score, _ = check_sharpness(sharp_image)
    blur_score, _ = check_sharpness(blurred_image)

    assert sharp_score > blur_score


def test_sharp_passes_blurred_fails(sharp_image, blurred_image) -> None:
    _, sharp_ok = check_sharpness(sharp_image, threshold=100.0)
    _, blur_ok = check_sharpness(blurred_image, threshold=100.0)

    assert sharp_ok is True
    assert blur_ok is False
