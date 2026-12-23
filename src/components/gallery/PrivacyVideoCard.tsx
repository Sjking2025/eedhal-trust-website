'use client';

import { useState } from 'react';
import { toPrivacyEnhancedYouTubeEmbedUrl } from '@/media/consentGuard';
import type { GalleryMediaItem } from '@/media/mediaTypes';

export interface PrivacyVideoCardProps {
  video: GalleryMediaItem;
}

/**
 * Tap-to-load documentary video card (`youtube-nocookie.com` facade or <= 3 MB local clip)
 * that sends zero third-party requests until the visitor explicitly clicks Play.
 */
export function PrivacyVideoCard({ video }: PrivacyVideoCardProps) {
  const [activated, setActivated] = useState(false);

  const safeYoutubeUrl =
    video.videoSource === 'youtube' && video.videoUrl
      ? toPrivacyEnhancedYouTubeEmbedUrl(video.videoUrl)
      : null;

  return (
    <article className="card video-doc-card">
      <div className="video-player-frame">
        {activated ? (
          safeYoutubeUrl ? (
            <iframe
              className="video-iframe"
              src={safeYoutubeUrl}
              title={video.title}
              allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : video.videoUrl ? (
            <video
              className="video-native"
              src={video.videoUrl}
              poster={video.imageUrl}
              controls
              playsInline
            >
              {video.captionsVttUrl ? (
                <track
                  kind="captions"
                  src={video.captionsVttUrl}
                  srcLang="en"
                  label="English captions"
                  default
                />
              ) : null}
            </video>
          ) : null
        ) : (
          <div className="video-poster-wrapper">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={video.imageUrl}
              alt={video.altText}
              className="video-poster-img"
              loading="lazy"
            />
            <button
              type="button"
              className="btn btn-primary btn-split video-tap-play"
              aria-label={`Play ${video.title}`}
              onClick={() => setActivated(true)}
            >
              <span>Play Documentary Clip</span>
              <span className="btn-arrow-chip" aria-hidden="true">
                &#9654;
              </span>
            </button>
          </div>
        )}
      </div>

      <div className="video-card-body">
        <span className="emc-eyebrow tabular-nums">
          {video.videoSource === 'youtube'
            ? 'Privacy-Enhanced YouTube (nocookie)'
            : 'Captioned Local Clip <= 3 MB'}
          {video.durationSeconds ? ` • ${video.durationSeconds}s` : ''}
        </span>
        <h2>{video.title}</h2>
        <p>{video.caption}</p>
        {video.captionsText ? (
          <details className="video-captions-disclosure">
            <summary>Read video captions &amp; transcript</summary>
            <p>{video.captionsText}</p>
          </details>
        ) : null}
      </div>
    </article>
  );
}
